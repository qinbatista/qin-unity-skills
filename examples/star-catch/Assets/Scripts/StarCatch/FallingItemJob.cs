using Unity.Burst;
using Unity.Collections;
using UnityEngine;
using UnityEngine.Jobs;

namespace Qin.UnitySamples.StarCatch
{
    public enum FallingPhase { Pooled = 0, Falling = 1, Low = 2 }

    public struct FallingItemState
    {
        public FallingPhase Phase;
        public float Speed;
    }

    [BurstCompile]
    public struct FallingItemJob : IJobParallelForTransform
    {
        public NativeArray<FallingItemState> States;
        public float LowHeight;
        public float DeltaTime;

        public void Execute(int index, TransformAccess item)
        {
            FallingItemState state = States[index];
            if (state.Phase == FallingPhase.Pooled) return;

            Vector3 position = item.position;
            position.y -= state.Speed * DeltaTime;
            item.position = position;
            state.Phase = position.y <= LowHeight ? FallingPhase.Low : FallingPhase.Falling;
            States[index] = state;
        }
    }
}
