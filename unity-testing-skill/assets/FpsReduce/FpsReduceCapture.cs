#if UNITY_EDITOR || ENABLE_PROFILER
using System;
using System.Globalization;
using System.IO;
using Unity.Profiling;
using UnityEngine;
using UnityEngine.Profiling;

namespace Qin.Testing
{
    /// Sample once at the start of Update in an isolated replay. Write only after measurement.
    public sealed class FpsReduceCapture : IDisposable
    {
        private struct Sample
        {
            public int Frame, Collections, LiveObjects;
            public double Milliseconds;
            public long Alloc, Managed, Reserved, UnityAllocated;
            public bool Checkpoint;
        }

        private readonly Sample[] samples;
        private ProfilerRecorder allocation;
        private int lastFrame, collections;
        private bool primed;
        public int Count { get; private set; }

        public FpsReduceCapture(int capacity)
        {
            if (!Debug.isDebugBuild) throw new InvalidOperationException("Use an instrumented development replay.");
            if (capacity < 1) throw new ArgumentOutOfRangeException(nameof(capacity));
            samples = new Sample[capacity];
            allocation = ProfilerRecorder.StartNew(ProfilerCategory.Memory, "GC Allocated In Frame", 1);
            lastFrame = Time.frameCount;
            collections = GC.CollectionCount(0);
        }

        public void RecordPreviousFrame(bool atMatchedCleanup = false, int liveObjects = -1)
        {
            int now = Time.frameCount;
            if (now != lastFrame + 1) throw new InvalidOperationException("Record every Update after initialization.");
            if (Count == samples.Length) throw new InvalidOperationException("Capture full. End the run or increase capacity.");
            int current = GC.CollectionCount(0);
            // The interval in which the recorder started contains only partial GC evidence.
            if (!primed)
            {
                primed = true;
                collections = current;
                lastFrame = now;
                return;
            }
            samples[Count++] = new Sample
            {
                Frame = lastFrame,
                Milliseconds = Time.unscaledDeltaTime * 1000.0,
                Alloc = allocation.Valid && allocation.Count > 0 ? allocation.LastValue : -1,
                Collections = current - collections,
                Checkpoint = atMatchedCleanup,
                LiveObjects = atMatchedCleanup ? liveObjects : -1,
                Managed = atMatchedCleanup ? Profiler.GetMonoUsedSizeLong() : 0,
                Reserved = atMatchedCleanup ? Profiler.GetMonoHeapSizeLong() : 0,
                UnityAllocated = atMatchedCleanup ? Profiler.GetTotalAllocatedMemoryLong() : 0
            };
            collections = current;
            lastFrame = now;
        }

        public void WriteCsv(TextWriter writer)
        {
            writer.WriteLine("frame,frame_ms,gc_alloc_bytes,gc_collections,checkpoint,managed_used_bytes,managed_reserved_bytes,unity_allocated_bytes,live_objects");
            for (int i = 0; i < Count; ++i)
            {
                var row = samples[i];
                writer.WriteLine(string.Join(",", row.Frame.ToString(CultureInfo.InvariantCulture),
                    row.Milliseconds.ToString("R", CultureInfo.InvariantCulture),
                    row.Alloc < 0 ? "" : row.Alloc.ToString(CultureInfo.InvariantCulture),
                    row.Collections.ToString(CultureInfo.InvariantCulture), row.Checkpoint ? "1" : "0",
                    Counter(row.Managed), Counter(row.Reserved), Counter(row.UnityAllocated),
                    row.LiveObjects < 0 ? "" : row.LiveObjects.ToString(CultureInfo.InvariantCulture)));
            }
        }

        private static string Counter(long bytes)
        {
            return bytes > 0 ? bytes.ToString(CultureInfo.InvariantCulture) : "";
        }

        public void Dispose()
        {
            allocation.Dispose();
        }
    }
}
#endif
