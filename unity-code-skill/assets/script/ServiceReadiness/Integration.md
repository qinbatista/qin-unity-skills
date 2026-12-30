# Launch and paid consumables

Use [ServiceReadiness.cs](ServiceReadiness.cs) in the receiving game's shared runtime assembly. Copy only that file, preserve its existing Unity GUID on updates and compare its bytes with the installed source. Resolve edits in the receiver before replacing a divergent copy. Keep the [demo](#build-the-demo) outside game assemblies. No store SDK, global singleton or recurring task is installed.

## Hand off sign-in

Install local owners and subscribe to callbacks before asynchronous work. Load local content alongside independent settings. Reveal a localized, painted, interactive landing screen without awaiting a platform response. Drive progress from actual work. Avoid fixed waits for a caption or preloading optional shops. Defer the native sign-in sheet until the landing screen has had a frame to draw. Keep direct entry and explicit sign-in working.

Keep device font enumeration out of launch. Calling `FontEngine.GetSystemFontNames` on a worker can still stall the first TextCore font asset on the main thread. Profile both threads before adding a warm-up. Prefer a packaged font for the landing screen. If a later view needs system fallback, measure its first use separately.

Own one `FirstFrameLogin` per active service owner. Pass presentation state and the shutdown, sign-out or account-reset guard into `TryStart`. Only the first allowed call starts automatic services. Set pending state before invoking a provider. Do not start a second login if manual sign-in is already pending. Leave explicit retry with the sign-in owner. Bind the authenticated player, backend and session generation before unlocking paid actions. Discard stale callbacks after switching accounts or storefronts.

For a live integration test, isolate the test application and select its environment before SDK initialization. When the shared sign-in adapter owns the authentication profile, let it choose the profile. Verify the expected player before reading a wallet or removing a test account. Never reset the user's profile to isolate a test.

## Open a shop

1. Open the panel immediately. In a fresh storefront, show an unavailable label until the current native catalog arrives. Feed the localized label, numeric amount and currency from the same product to `StoreQuote.TryFormat`. Never use a reference dollar amount, device region or conversion table to fill missing data. Reject stale storefronts even when their currency matches.
2. Map only configured product IDs. Reject duplicates, incomplete metadata and inconsistent currencies. Keep balances independent of product availability. Call `CatalogRecovery.Classify` with current metadata, whether any valid mapped product can be bought and whether an order is pending. Six prices with no eligible offer still need another read. A partial shelf enables only eligible products. An outstanding order goes to reconciliation even when there are no offers.
3. Use one `CatalogRecovery` per open shop. Feed `CanRecover` the open, online, payment-pending and retryable-failure states. Pass its result to `TryTakeRead` on the main thread with unscaled monotonic seconds and a busy flag. An in-flight read or result projection cannot overlap another read. A true result permits one silent environment or catalog read. The 1, 2 and 4 second delays stop after three attempts. Never call purchase, receipt refresh requiring interaction or grant from this path.
4. Cancel the deadline when offline, blocked or closed. Call `Reset` on close, a fresh open, a player-requested retry, a new account or success. Repeated renders must keep the existing budget. After the last failure expose an actionable retry. Reentering the shop should not reuse an all-disabled shelf.
5. Capture a `StoreQuote` from the rendered offer. Recheck player, wallet, account and storefront generation, SKU availability and absence of an outstanding order at tap time. Match the fresh offer against that exact quote. If any field changes, refresh the display and require a new tap. A matching quote alone never authorizes an order. Follow the [purchase workflow](../../../references/unity-service-integration.md#purchase-and-durable-side-effects) for verification, durable grants and acknowledgement.

## Build the demo

Use a disposable Unity 6 desktop receiver in a tagged [Unity CLI workspace](../../../references/unity-cli.md#unity-cli-and-recording-output-locations). Copy `ServiceReadiness.cs` and the contents of [Demo](Demo/ReadinessDemo.cs) into the empty `Assets` directory. Preserve [Editor/BuildReadinessDemo.cs](Demo/Editor/BuildReadinessDemo.cs). The build writes a scene and changes only the disposable Player settings. Set `READINESS_DEMO_OUTPUT` to an absolute desktop Player path under that run. Invoke the selected CLI through the workspace launcher.

```text
run <receiver> --non-interactive --no-pager --no-tail --log-file <run>/build.log -- -nographics -executeMethod BuildReadinessDemo.Build
<player-executable> -batchmode -nographics -noaudio -logFile <run>/demo.log
```

Require exit 0, the final `READINESS_DEMO_PASS` line and zero purchases. The standalone Player advances real frames and unscaled time with scripted provider state. Rebuild after changing the runtime. Follow the in-app purchase check in Unity Testing via the [task menu](../../../references/global-skill-routing.md#choose-by-task) in the receiving game before claiming provider coverage.
