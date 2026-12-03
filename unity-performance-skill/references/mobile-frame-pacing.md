# Mobile frame pacing

Use this package when the selected Unity game needs mobile frame rate control. It includes the detector, tier policy, Unity frame rate setter and iOS bridge. Android reads the OS through Unity's Java bridge. The package declares the built-in Android JNI module dependency so a blank receiver can compile the Android provider. The embedded package supports Unity 2022.3 and later. A mobile Player starts one controller before the first scene. The controller persists across scene loads.

## Integrate into the selected game

Follow the game's current rules and mobile runtime scope. Use the installer from the installed Skill. Pass the exact game root and an existing task Cache run on the same volume. The same command checks current ownership and installs a missing package without editing scenes, prefabs, the package manifest or build profiles.

```text
macOS/Linux: python3 -B "<skill>/scripts/ensure_mobile_frame_pacing.py" --project-root "<game>" --work-dir "<task-run>"
Windows PowerShell: py -3 -B "<skill>\scripts\ensure_mobile_frame_pacing.py" --project-root "<game>" --work-dir "<task-run>"
```

`installed` places the package in `Packages/com.qin.mobile-frame-pacing`. An unchanged repeat reports `already-installed`. An existing version or custom version reports `existing-package` and stays in its game. An incomplete or misidentified package reports its missing files or identity. Resolve those inputs at their actual owner before retrying.

`existing-owner` reports an existing pacing setter, detector class or Adaptive Performance dependency. Inspect its active scenes and settings before filling a missing capability within that owner. Keep one writer for the Unity frame rate. The installer scans runtime source and local packages. Check compiled plugins and build-profile settings separately when they supply pacing. In a Player, the controller yields if another writer already owns a target or takes over at runtime. Add `--check` for a read-only result.

## Choose the game's policy

| Tier | Requested target |
| --- | --- |
| `DeviceMaximum` | Current display refresh rate rounded up to an integer, or 60 when Unity reports no usable refresh rate |
| `Fps120` | 120 FPS |
| `Fps60` | 60 FPS |
| `Fps30` | 30 FPS |

The default begins at `DeviceMaximum`. Mild heat caps it at 120. High thermal or memory pressure or power saving caps it at 60. Continuous slow frames step down through the tiers. Critical pressure requests 30 immediately. A reduced tier lasts for the current mode.

When the game has separate menus and playable phases, bind the package to the real lifecycle commands. For example, enter a fixed 60 FPS menu and an adaptive 120 FPS play session through these calls.

```csharp
using Qin.Unity.FramePacing;

MobileFramePacing.BeginMode(FrameRateTier.Fps60, adaptive: false);
MobileFramePacing.BeginMode(FrameRateTier.Fps120);
```

Call once at mode entry, including the first playable scene or the next round. `BeginMode` starts a fresh tier and frame sample history. Keep each game's actual entry tier, critical response, and recovery policy at its existing owner. Supply the optional `selectTier` delegate for a different mapping. The delegate takes the current tier and `DevicePressure` and returns the requested tier. A game with a named assembly definition adds a reference to `Qin.Unity.FramePacing` before calling the package. A game with its own frame rate writer can use the detector and policy from its existing control code when integrating the source, retaining that single writer.

`DeviceMaximum` uses Unity's current display information. The fixed tiers write their requested rates. Unity and the OS determine achieved cadence subject to the display, workload and power policy. The expected frame budget accounts for the display's integer refresh division. Inspect on-demand rendering and the game's iOS ProMotion support when diagnosing achieved rates. [Unity target frame rate](https://docs.unity.com/en-us/engine/6000.0/script-reference/unityengine/application/targetframerate)

## Read device pressure

| Signal | Source and cadence |
| --- | --- |
| Thermal | iOS `NSProcessInfo.thermalState` through the iOS-only bridge. Android `PowerManager.getCurrentThermalStatus()` on API 29 and later. Polled once a second. An unavailable reading is null. |
| Power saving | iOS `NSProcessInfo.isLowPowerModeEnabled` and Android `PowerManager.isPowerSaveMode()`. Polled once a second. An unavailable reading is null. |
| Memory | Unity 6's `Application.memoryUsageChanged` supplies high and critical warnings where the platform exposes them. Unity 2022.3 uses `Application.lowMemory` as a critical warning. The highest recent warning stays active for 30 seconds. |
| Frame overload | Compare unscaled frame intervals with the estimated cadence for the current tier. At least half the frames in each of three consecutive one-second windows must exceed 120% of the budget. Samples reset when pacing changes or the player resumes. |

`CurrentPressure` exposes each signal. `DevicePerformanceMonitor` also supports a caller-owned sampler. Call `Sample` on the main thread with monotonic elapsed time, frame duration and an expected budget. A zero budget disables frame sampling. Dispose the monitor at the end of its owner and clear the frame window when the workload changes.

## Verify the receiving game

Reopen the installed package through the project's Unity CLI. Check one startup owner and exercise the game's real menu and gameplay commands. Record the requested tier at each transition. Cover isolated hitches, sustained slow frames, thermal or memory escalation, pause/resume, reentry and an existing writer. Compare expected cadence with measured frames only on the actual runtime and display.

For platform checks, verify that the iOS Objective-C++ source appears in the export and links to the managed bridge. Run the Android Player against a supported device or emulator to read the available OS signals. Treat controlled pressure inputs and actual OS notifications as separate evidence. Use the test owner's platform and native cleanup rules.
