using System;
using Qin.Unity.FramePacing;
using UnityEngine;

namespace Qin.Testing
{
    // Optional adapter for com.qin.mobile-frame-pacing. Register with the game's one mode owner.
    // Do not register during comparative timing. It never writes Application.targetFrameRate.
    public sealed class FrameTriagePolicy
    {
        private readonly StepwiseFrameRatePolicy steps = new StepwiseFrameRatePolicy(3);
        private double healthySince = double.NaN, lastTrial = double.NegativeInfinity, delay = 8;
        private bool recovering, reduceNext;

        // Call on pause/resume and at mode boundaries. Bind a separate instance to each workload.
        public void ResetWindow()
        {
            steps.Reset();
            healthySince = double.NaN;
        }

        public FrameRateTier Select(FrameRateTier tier, DevicePressure pressure)
            => Evaluate(tier, pressure, Time.realtimeSinceStartupAsDouble);

        public FrameRateTier Evaluate(FrameRateTier tier, DevicePressure pressure, double now)
        {
            var signals = new DevicePressure(
                pressure.Thermal == DevicePressureLevel.Mild ? DevicePressureLevel.Normal : pressure.Thermal,
                pressure.Memory, pressure.IsPowerSaving, pressure.HasSustainedFrameOverload);
            if (tier != FrameRateTier.Fps30)
            {
                healthySince = double.NaN;
                var next = steps.Select(tier, signals, now);
                if (next != tier)
                {
                    reduceNext = true;
                    if (next == FrameRateTier.Fps30)
                        delay = now - lastTrial < 12 ? Math.Min(60, delay * 2) : 8;
                }
                return next;
            }

            // Never infer recovery from a missing platform reading.
            if (signals.Level != DevicePressureLevel.Normal || !signals.Thermal.HasValue ||
                !signals.IsPowerSaving.HasValue)
            {
                healthySince = double.NaN;
                return tier;
            }
            if (double.IsNaN(healthySince)) healthySince = now;
            if (now - healthySince < delay) return tier;
            lastTrial = now;
            ResetWindow();
            return FrameRateTier.Fps60;
        }

        // Consume only after the next action is accepted. Keep existing objects and rewards intact.
        public int BeginAcceptedBatch(int requested, int approvedLimit)
        {
            if (requested < 0 || approvedLimit < 0) throw new ArgumentOutOfRangeException();
            int count = reduceNext ? Math.Min(requested, approvedLimit) : requested;
            reduceNext = false;
            return count;
        }

        // Opt in only after confirming this package owns pacing and the desired mode is configured.
        public bool TryRestore(GameObject persistentHost)
        {
#if UNITY_IOS && !UNITY_EDITOR
            if (MobileFramePacing.CurrentTier.HasValue || Application.targetFrameRate != -1)
            {
                recovering = false;
                return false;
            }
            if (recovering || !persistentHost || !persistentHost.activeInHierarchy) return false;
            recovering = true;
            var owner = UnityEngine.Object.FindFirstObjectByType<MobileFramePacing>(FindObjectsInactive.Include);
            if (!owner) persistentHost.AddComponent<MobileFramePacing>();
            else if (owner.gameObject.activeInHierarchy) owner.enabled = true;
            return MobileFramePacing.CurrentTier.HasValue;
#else
            return false;
#endif
        }
    }
}
