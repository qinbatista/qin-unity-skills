using System;

namespace Qin.Unity.Services
{
    // Call from the main thread. Own one instance per entry owner, never per screen.
    public sealed class FirstFrameLogin
    {
        private bool _started;

        public bool TryStart(bool presented, bool blocked)
        {
            if (!presented || blocked || _started) return false;
            // Latch before calling a provider that may invoke its callback inline.
            _started = true;
            return true;
        }
    }

    public enum CatalogUse
    {
        ReadAgain,
        RecoverOrder,
        SellAvailableOffers
    }

    public sealed class CatalogRecovery
    {
        private const int AttemptLimit = 3;
        private int _attempts;
        private double _due;
        private bool _scheduled;

        // Pass only the availability of mapped, validated products in the current storefront.
        public static CatalogUse Classify(bool currentMetadata, bool anyAvailable, bool orderPending)
        {
            if (orderPending) return CatalogUse.RecoverOrder;
            return currentMetadata && anyAvailable ? CatalogUse.SellAvailableOffers : CatalogUse.ReadAgain;
        }

        public bool CanRecover(bool open, bool online, bool paymentPending, bool needsRead)
        {
            return open && online && !paymentPending && needsRead && _attempts < AttemptLimit;
        }

        // Use a monotonic unscaled clock. Only a silent read may follow a true result.
        public bool TryTakeRead(double now, bool eligible, bool busy)
        {
            if (!eligible || _attempts >= AttemptLimit || double.IsNaN(now) || double.IsInfinity(now))
            {
                _scheduled = false;
                return false;
            }
            if (!_scheduled)
            {
                _scheduled = true;
                _due = now + (1 << _attempts);
            }
            if (now < _due || busy) return false;
            _scheduled = false;
            _attempts++;
            return true;
        }

        // Reset on a fresh open, close, explicit retry, owner change or successful recovery.
        public void Reset()
        {
            _attempts = 0;
            _scheduled = false;
        }
    }

    // Snapshot one paid consumable from a single provider response. Never infer currency from locale.
    public readonly struct StoreQuote
    {
        private readonly string _product;
        private readonly string _storeProduct;
        private readonly decimal _amount;
        private readonly string _currency;
        private readonly string _localizedPrice;

        public StoreQuote(string product, string storeProduct, decimal amount, string currency, string localizedPrice)
        {
            _product = product;
            _storeProduct = storeProduct;
            _amount = amount;
            _currency = currency;
            _localizedPrice = localizedPrice;
        }

        public static bool TryFormat(string localizedPrice, decimal amount, string currency, out string label)
        {
            label = "—";
            if (amount <= 0m || string.IsNullOrWhiteSpace(localizedPrice) || string.IsNullOrWhiteSpace(currency)) return false;
            string code = currency.Trim().ToUpperInvariant();
            if (code.Length != 3 || code == "XXX") return false;
            foreach (char letter in code)
                if (letter < 'A' || letter > 'Z') return false;

            string trimmed = localizedPrice.Trim();
            label = trimmed.IndexOf(code, StringComparison.OrdinalIgnoreCase) >= 0 ? trimmed : trimmed + " " + code;
            return true;
        }

        // The caller must also check player, storefront generation, provider environment and availability.
        public bool Matches(StoreQuote displayed)
        {
            if (string.IsNullOrWhiteSpace(_product) || string.IsNullOrWhiteSpace(_storeProduct)) return false;
            if (_product != displayed._product || _storeProduct != displayed._storeProduct || _amount != displayed._amount) return false;
            if (_currency != displayed._currency || _localizedPrice != displayed._localizedPrice) return false;
            return TryFormat(_localizedPrice, _amount, _currency, out string label);
        }
    }
}
