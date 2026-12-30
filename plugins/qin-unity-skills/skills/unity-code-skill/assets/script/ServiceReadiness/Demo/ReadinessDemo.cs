using System;
using System.Collections;
using Qin.Unity.Services;
using UnityEngine;

public sealed class ReadinessDemo : MonoBehaviour
{
    private readonly FirstFrameLogin _login = new FirstFrameLogin();
    private readonly CatalogRecovery _reads = new CatalogRecovery();
    private int _checks;
    private int _purchaseRequests;

    private IEnumerator Start()
    {
        int firstFrame = Time.frameCount;
        Check(!_login.TryStart(false, false), "No login before presentation");
        yield return null;
        bool localInput = Time.frameCount > firstFrame;
        Check(localInput && !_login.TryStart(true, true), "Blocked owner leaves entry available");
        Check(_login.TryStart(localInput, false), "One login requested after a local frame");
        yield return null;
        Check(localInput && !_login.TryStart(true, false), "Input usable while login is pending");
        CheckQuotes();
        CheckShelf();
        double start = Time.realtimeSinceStartupAsDouble;
        for (int index = 0; index < 3; index++)
        {
            double begin = Time.realtimeSinceStartupAsDouble;
            while (!_reads.TryTakeRead(Time.realtimeSinceStartupAsDouble, _reads.CanRecover(true, true, false, true), false))
            {
                CheckDeadline(start);
                yield return null;
            }
            double waited = Time.realtimeSinceStartupAsDouble - begin;
            Check(waited >= (1 << index), "Silent read after " + (1 << index) + " seconds");
        }
        Check(!_reads.CanRecover(true, true, false, true), "Bounded read budget");
        Check(!_reads.TryTakeRead(1000000d, true, false), "No fourth read");
        _reads.Reset();
        Check(!_reads.TryTakeRead(0d, true, false), "Reopen starts a fresh delay");
        Check(!_reads.TryTakeRead(1d, true, true), "Busy provider cannot overlap a read");
        Check(_reads.TryTakeRead(2d, true, false), "One read after provider clears");
        Check(!_reads.TryTakeRead(3d, true, false), "Second delay begins");
        Check(!_reads.TryTakeRead(6d, false, false), "Close cancels the deadline");
        Check(!_reads.TryTakeRead(8d, true, false), "Resume cannot burst");
        Check(_purchaseRequests == 0, "No purchase dispatched by any refresh");
        Debug.Log("READINESS_DEMO_PASS checks=" + _checks + " purchases=" + _purchaseRequests + " provider=scripted");
        Application.Quit(0);
    }

    private void CheckShelf()
    {
        Check(CatalogRecovery.Classify(false, false, false) == CatalogUse.ReadAgain, "Balance without products");
        Check(CatalogRecovery.Classify(false, true, false) == CatalogUse.ReadAgain, "Stale storefront");
        bool[] offers = new bool[6];
        Check(Use(offers) == CatalogUse.ReadAgain, "Six priced disabled offers");
        offers[2] = true;
        Check(Use(offers) == CatalogUse.SellAvailableOffers, "Partial availability");
        for (int index = 0; index < offers.Length; index++) offers[index] = true;
        Check(Use(offers) == CatalogUse.SellAvailableOffers, "All six restored");
        Check(CatalogRecovery.Classify(true, true, true) == CatalogUse.RecoverOrder, "Pending order wins over new sales");
        Check(!_reads.CanRecover(true, true, true, true), "Never retry an order");
        Check(!_reads.CanRecover(false, true, false, true), "Closed");
        Check(!_reads.CanRecover(true, false, false, true), "Offline");
        Check(!_reads.CanRecover(true, true, false, false), "Recovered");
    }

    private static CatalogUse Use(bool[] offers)
    {
        return CatalogRecovery.Classify(true, Array.IndexOf(offers, true) >= 0, false);
    }

    private void CheckQuotes()
    {
        StoreQuote current = new StoreQuote("coins", "store.coins", 8m, "CNY", "¥8.00");
        StoreQuote old = new StoreQuote("coins", "store.coins", 0.99m, "USD", "$0.99");
        Check(StoreQuote.TryFormat("¥8.00", 8m, "CNY", out string label) && label == "¥8.00 CNY", "Local price and currency");
        Check(!StoreQuote.TryFormat("", 8m, "CNY", out label) && label == "—", "No placeholder dollar price");
        Check(!StoreQuote.TryFormat("$0.99", 0.99m, "XXX", out label), "Reject unknown currency");
        Check(!default(StoreQuote).Matches(default), "Uninitialized quote");
        Check(current.Matches(current), "Exact quote");
        Check(!current.Matches(new StoreQuote("coins", "store.other", 8m, "CNY", "¥8.00")), "Different native SKU");
        Check(!current.Matches(new StoreQuote("coins", "store.coins", 9m, "CNY", "¥8.00")), "Price changed");
        if (current.Matches(old)) _purchaseRequests++;
        Check(_purchaseRequests == 0, "Storefront change vetoes the original tap");
    }

    private void Check(bool passed, string operation)
    {
        if (!passed) Fail(operation);
        _checks++;
        Debug.Log("READINESS_CHECK " + operation);
    }

    private static void CheckDeadline(double start)
    {
        if (Time.realtimeSinceStartupAsDouble - start > 20d) Fail("Read schedule stalled");
    }

    private static void Fail(string operation)
    {
        Debug.LogError("READINESS_DEMO_FAIL " + operation);
        Application.Quit(1);
        throw new InvalidOperationException(operation);
    }
}
