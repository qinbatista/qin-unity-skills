// Run on the session owner. The map and preview may close independently.
IEnumerator OpenCave(string key, RawImage map, RawImage preview)
{
    var download = Addressables.DownloadDependenciesAsync(key, false);
    try
    {
        yield return download;
        if (download.Status != AsyncOperationStatus.Succeeded) yield break;
    }
    finally
    {
        if (download.IsValid()) Addressables.Release(download);
    }

    yield return new WaitUntil(() => !map || map.isActiveAndEnabled);
    if (!map) yield break;
    var main = Addressables.LoadAssetAsync<Texture2D>(key);
    var small = default(AsyncOperationHandle<Texture2D>);
    try
    {
        yield return main;
        if (main.Status != AsyncOperationStatus.Succeeded ||
            !map || !map.isActiveAndEnabled) yield break;
        map.texture = main.Result;

        if (preview && preview.isActiveAndEnabled)
        {
            small = Addressables.LoadAssetAsync<Texture2D>(key);
            yield return small;
            if (small.Status == AsyncOperationStatus.Succeeded &&
                preview && preview.isActiveAndEnabled && map && map.isActiveAndEnabled)
            {
                preview.texture = small.Result;
                yield return new WaitUntil(() => !preview || !preview.isActiveAndEnabled
                                               || !map || !map.isActiveAndEnabled);
                if (preview) preview.texture = null;
            }
            Addressables.Release(small);
            small = default;
        }
        yield return new WaitUntil(() => !map || !map.isActiveAndEnabled);
    }
    finally
    {
        if (preview && small.IsValid()) preview.texture = null;
        if (map) map.texture = null;
        if (small.IsValid()) Addressables.Release(small);
        if (main.IsValid()) Addressables.Release(main);
    }
}
