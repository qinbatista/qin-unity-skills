// Teaching examples link to the rule. Verbatim excerpts also carry their file and first line.
// Each rule carries Chinese in title and why and English in titleEn and whyEn.
const codeRules = [
  {
    "id": "game",
    "rules": [
      {
        "id": "stage-enum",
        "title": "枚举成员显式编号",
        "titleEn": "Number every enum member",
        "why": "一局游戏只有三个阶段，用枚举表达。每个成员写明编号，序列化值不随成员顺序变化。",
        "whyEn": "A run has three stages, so an enum names them. Every member carries its number, so a serialized value survives reordering.",
        "guide": "scriptableobject-data-contracts.md#design-and-review-a-data-owner",
        "focus": "Playing = 1",
        "check": "调整成员顺序或插入新成员后，已序列化的阶段值含义不变。",
        "file": "examples/star-catch/Assets/Scripts/StarCatch/GameStage.cs",
        "line": 3,
        "code": "public enum GameStage { Ready = 0, Playing = 1, GameOver = 2 }"
      },
      {
        "id": "value-record",
        "title": "结构体承载一行规则",
        "titleEn": "Hold one row of rules in a struct",
        "why": "每种掉落物的分值、伤害与速度属于同一条记录。字段私有并序列化，对外只提供只读属性。",
        "whyEn": "The score, damage and speed of one falling kind form one record. Its fields are private and serialized, and callers get read-only properties.",
        "guide": "scriptableobject-data-contracts.md#design-and-review-a-data-owner",
        "focus": "public struct FallingItemData",
        "check": "外部代码只能读取记录，数值只在配置资产中修改。",
        "file": "examples/star-catch/Assets/Scripts/StarCatch/FallingItemData.cs",
        "line": 6,
        "code": "public enum FallingKind { None = 0, Star = 1, Bomb = 2 }\n\n[Serializable]\npublic struct FallingItemData\n{\n    [SerializeField] private FallingKind _kind;\n    [SerializeField, Min(0)] private int _catchScore;\n    [SerializeField, Min(0)] private int _catchDamage;\n    [SerializeField, Min(0)] private int _missDamage;\n    [SerializeField, Min(0.1f)] private float _fallSpeed;\n    [SerializeField, Min(0f)] private float _spawnWeight;\n    [SerializeField] private Color _color;\n\n    public FallingKind Kind => _kind;\n    public int CatchScore => _catchScore;\n    public int CatchDamage => _catchDamage;\n    public int MissDamage => _missDamage;\n    public float FallSpeed => _fallSpeed;\n    public float SpawnWeight => _spawnWeight;\n    public Color Color => _color;\n}"
      },
      {
        "id": "config-index",
        "title": "配置 SO 只建一次索引",
        "titleEn": "Index the configuration once",
        "why": "策划数据集中在一个配置 SO。首次查询时建好字典并校验重复，之后每次查询都是一次 TryGetValue。",
        "whyEn": "Authored tuning lives in one configuration ScriptableObject. The first lookup builds and validates the dictionary, and every later lookup is one TryGetValue.",
        "guide": "scriptableobject-data-contracts.md#design-and-review-a-data-owner",
        "focus": "_byKind.TryGetValue",
        "check": "种类重复或为空时在建索引阶段报错，错误数据不会进入运行。",
        "file": "examples/star-catch/Assets/Scripts/StarCatch/SOStarCatchConfig.cs",
        "line": 33,
        "code": "public bool TryGetItem(FallingKind kind, out FallingItemData item)\n{\n    if (_byKind == null) BuildIndex();\n    return _byKind.TryGetValue(kind, out item);\n}\n\npublic FallingKind PickKind(float roll)\n{\n    if (_byKind == null) BuildIndex();\n    float remaining = Mathf.Clamp01(roll) * _totalWeight;\n    for (int index = 0; index < _items.Length; index++)\n    {\n        remaining -= _items[index].SpawnWeight;\n        if (remaining < 0f) return _items[index].Kind;\n    }\n    return _items[_items.Length - 1].Kind;\n}\n\nprivate void BuildIndex()\n{\n    Dictionary<FallingKind, FallingItemData> index = new Dictionary<FallingKind, FallingItemData>(_items.Length);\n    float total = 0f;\n    foreach (FallingItemData item in _items)\n    {\n        if (item.Kind == FallingKind.None || !index.TryAdd(item.Kind, item)) throw new InvalidDataException($\"Expected one row for each falling kind. Found '{item.Kind}' in {name}.\");\n        total += item.SpawnWeight;\n    }\n    if (total <= 0f) throw new InvalidDataException($\"Expected a positive spawn weight in {name}.\");\n    _totalWeight = total;\n    _byKind = index;\n}\n\nprivate void OnValidate() => _byKind = null;\npublic void OnAfterDeserialize() => _byKind = null;\npublic void OnBeforeSerialize() { }"
      },
      {
        "id": "session-data",
        "title": "会话数据只有一个写入方",
        "titleEn": "Give session data one writer",
        "why": "阶段、分数、生命与最高分只由这个 SO 的方法修改。数值真正变化时才触发对应事件。",
        "whyEn": "Only this ScriptableObject's own operations change the stage, score, lives and best score. An event fires only when its value actually changes.",
        "guide": "unity-game-code-structure-design.md#data",
        "focus": "public void Settle",
        "check": "界面与 Manager 只能调用 Begin 与 Settle，无法直接改写分数或生命。",
        "file": "examples/star-catch/Assets/Scripts/StarCatch/SOStarCatchRunData.cs",
        "line": 39,
        "code": "public void Begin()\n{\n    if (_stage == GameStage.Playing) return;\n    SetScore(0);\n    SetLives(_config.StartingLives);\n    SetStage(GameStage.Playing);\n}\n\npublic void Settle(FallingItemData item, bool caught)\n{\n    if (_stage != GameStage.Playing) return;\n    if (caught) SetScore(_score + item.CatchScore);\n    SetLives(Mathf.Max(0, _lives - (caught ? item.CatchDamage : item.MissDamage)));\n    if (_lives > 0) return;\n    SetBest(Mathf.Max(_best, _score));\n    SetStage(GameStage.GameOver);\n}\n\nprivate void SetStage(GameStage stage)\n{\n    if (_stage == stage) return;\n    _stage = stage;\n    StageChanged.Invoke(stage);\n}\n\nprivate void SetScore(int score)\n{\n    if (_score == score) return;\n    _score = score;\n    ScoreChanged.Invoke(score);\n}\n\nprivate void SetLives(int lives)\n{\n    if (_lives == lives) return;\n    _lives = lives;\n    LivesChanged.Invoke(lives);"
      },
      {
        "id": "save-property",
        "title": "存档字段经属性读写",
        "titleEn": "Save a field through a property",
        "why": "最高分使用 LocalFile 模式。读写都经过属性，存档时机与文件写入由基类负责。",
        "whyEn": "The best score uses LocalFile mode. Reads and writes go through the property, and the base class owns the checkpoint and the file write.",
        "guide": "unity-lifecycle-and-serialization.md#scriptableobject-local-files",
        "focus": "Write(ref _bestScore",
        "check": "新的运行会话开始后，最高分从存档恢复。",
        "file": "examples/star-catch/Assets/Scripts/StarCatch/SOStarCatchSave.cs",
        "line": 6,
        "code": "public sealed class SOStarCatchSave : SODataController\n{\n    [SerializeField] private int _bestScore;\n    public override SODataMode? RequiredMode => SODataMode.LocalFile;\n    public int BestScore { get => Read(ref _bestScore); set => Write(ref _bestScore, Mathf.Max(0, value)); }\n}"
      },
      {
        "id": "session-manager",
        "title": "单例 Manager 管理会话",
        "titleEn": "Let a Singleton own the session",
        "why": "Manager 只序列化 SO 引用。重复实例在 Awake 中退出，订阅在 OnEnable 与 OnDisable 中成对出现。",
        "whyEn": "The Manager serializes only ScriptableObject references. A duplicate leaves in Awake, and each subscription in OnEnable has its match in OnDisable.",
        "guide": "unity-game-code-structure-design.md#singleton-managers",
        "focus": "if (Instance != this) return;",
        "check": "场景中出现第二个同类 Manager 时，它不订阅事件，也不关闭存档。",
        "file": "examples/star-catch/Assets/Scripts/StarCatch/StarCatchManager.cs",
        "line": 6,
        "code": "public sealed class StarCatchManager : Singleton<StarCatchManager>\n{\n    [SerializeField] private SOStarCatchRunData _run;\n    [SerializeField] private SOStarCatchSave _save;\n\n    public override void Awake()\n    {\n        base.Awake();\n        if (Instance != this) return;\n        _run.ResetSession();\n    }\n\n    private void OnEnable()\n    {\n        if (Instance != this) return;\n        _run.BestChanged += SaveBest;\n        _save.DataChanged += RestoreBest;\n    }\n\n    private void Start()\n    {\n        if (Instance == this) RestoreBest(nameof(SOStarCatchSave.BestScore));\n    }\n\n    private void OnDisable()\n    {\n        if (Instance != this) return;\n        _run.BestChanged -= SaveBest;\n        _save.DataChanged -= RestoreBest;\n    }\n\n    public override void OnDestroy()\n    {\n        try\n        {\n            if (Instance == this) _save.CloseData();\n        }\n        finally\n        {\n            base.OnDestroy();\n        }\n    }"
      },
      {
        "id": "job-state",
        "title": "Job 写入位置并给出阶段",
        "titleEn": "Move every item in one Job",
        "why": "全部掉落物的位置由一个 Burst 编译的 Job 写入。状态结构体只包含 Job 读写的字段，并用枚举给出每个槽位的阶段。",
        "whyEn": "One Burst-compiled Job writes the position of every falling item. Its state struct holds only the fields the Job uses, and an enum reports each slot's phase.",
        "guide": "unity-game-code-structure-design.md#completed-job-batches",
        "focus": "item.position = position;",
        "check": "停用掉落物的 Controller 后，物体仍按原速度下落。",
        "file": "examples/star-catch/Assets/Scripts/StarCatch/FallingItemJob.cs",
        "line": 8,
        "code": "public enum FallingPhase { Pooled = 0, Falling = 1, Low = 2 }\n\npublic struct FallingItemState\n{\n    public FallingPhase Phase;\n    public float Speed;\n}\n\n[BurstCompile]\npublic struct FallingItemJob : IJobParallelForTransform\n{\n    public NativeArray<FallingItemState> States;\n    public float LowHeight;\n    public float DeltaTime;\n\n    public void Execute(int index, TransformAccess item)\n    {\n        FallingItemState state = States[index];\n        if (state.Phase == FallingPhase.Pooled) return;\n\n        Vector3 position = item.position;\n        position.y -= state.Speed * DeltaTime;\n        item.position = position;\n        state.Phase = position.y <= LowHeight ? FallingPhase.Low : FallingPhase.Falling;\n        States[index] = state;\n    }\n}"
      },
      {
        "id": "batch-publish",
        "title": "每个物理步只发布一次结果",
        "titleEn": "Publish one batch per fixed step",
        "why": "FixedUpdate 中没有循环。场上没有掉落物时直接返回，否则调度 Job、等待完成并发布一次只读结果。",
        "whyEn": "FixedUpdate holds no loop and returns when nothing is falling. Otherwise it schedules the Job, completes it and publishes one read-only batch.",
        "guide": "unity-game-code-structure-design.md#completed-job-batches",
        "focus": "StateCompleted.Invoke",
        "check": "场上没有掉落物时，StateCompleted 不再触发。",
        "file": "examples/star-catch/Assets/Scripts/StarCatch/FallingItemManager.cs",
        "line": 49,
        "code": "private void FixedUpdate()\n{\n    if (_falling == 0) return;\n    _job.DeltaTime = Time.fixedDeltaTime;\n    _job.Schedule(_roots).Complete();\n    StateCompleted.Invoke(_states.AsReadOnly());"
      },
      {
        "id": "bounded-pool",
        "title": "固定容量的对象池",
        "titleEn": "Reuse a fixed pool",
        "why": "对象池在绑定时一次建满。发射时取出一个空闲槽位，池满则拒绝，运行期间不再创建或销毁对象。",
        "whyEn": "The pool fills once at binding. A launch takes a free slot and a full pool refuses, so play creates and destroys no object.",
        "guide": "runtime-resources-and-gc.md#own-acquisition-and-release",
        "focus": "_free.Pop()",
        "check": "池满后继续发射，场上物体数量不再增加，子物体数量始终等于池容量。",
        "file": "examples/star-catch/Assets/Scripts/StarCatch/FallingItemManager.cs",
        "line": 98,
        "code": "internal void Launch(FallingKind kind, float x)\n{\n    if (_free.Count == 0 || !_config.TryGetItem(kind, out FallingItemData data)) return;\n\n    int slot = _free.Pop();\n    FallingItemController item = _items[slot];\n    item.transform.position = new Vector3(x, _config.SpawnHeight, 0f);\n    item.Show(data.Color);\n    _launched[slot] = data;\n    _states[slot] = new FallingItemState { Phase = FallingPhase.Falling, Speed = data.FallSpeed };\n    _falling++;\n    item.gameObject.SetActive(true);\n}\n\npublic void Settle(int slot, Collider2D other)\n{\n    if (_states[slot].Phase == FallingPhase.Pooled || (other != _basket && other != _floor)) return;\n\n    Release(slot);\n    _run.Settle(_launched[slot], other == _basket);"
      },
      {
        "id": "spawn-timer",
        "title": "定时生成使用缓存的等待对象",
        "titleEn": "Spawn on a cached wait",
        "why": "生成间隔由协程和一个缓存的 WaitForSeconds 控制。阶段事件负责启动与停止，Update 中没有计时代码。",
        "whyEn": "A coroutine and one cached WaitForSeconds time the spawns. The stage event starts and stops it, and Update holds no timer.",
        "guide": "unity-csharp-rules.md#runtime-cost-rules",
        "focus": "yield return _spawnWait;",
        "check": "离开进行阶段后协程停止，场上的掉落物全部回收。",
        "file": "examples/star-catch/Assets/Scripts/StarCatch/FallingItemManager.cs",
        "line": 120,
        "code": "private void ApplyStage(GameStage stage)\n{\n    if (stage == GameStage.Playing)\n    {\n        _spawning = StartCoroutine(SpawnOnTimer());\n        return;\n    }\n\n    StopCoroutine(_spawning);\n    for (int slot = 0; slot < _items.Length; slot++)\n    {\n        if (_states[slot].Phase != FallingPhase.Pooled) Release(slot);\n    }\n}\n\nprivate IEnumerator SpawnOnTimer()\n{\n    while (true)\n    {\n        yield return _spawnWait;\n        Launch(_config.PickKind(Random.value), Random.Range(-_config.SpawnHalfWidth, _config.SpawnHalfWidth));\n    }"
      },
      {
        "id": "slot-controller",
        "title": "Controller 只读取自己的槽位",
        "titleEn": "Read one slot in the Controller",
        "why": "掉落物 Controller 只处理自身的表现。它读取自己的槽位，把接触结果交给 Manager，且仅在状态变化时切换显示。",
        "whyEn": "The item Controller handles only its own presentation. It reads its slot, reports its contact to the Manager and switches the warning only on a change.",
        "guide": "unity-game-code-structure-design.md#completed-job-batches",
        "focus": "states[_slot]",
        "check": "两个掉落物重叠时互不结算，只有篮子与地面触发结算。",
        "file": "examples/star-catch/Assets/Prefabs/StarCatch/FallingItem/FallingItemController.cs",
        "line": 21,
        "code": "private void OnEnable()\n{\n    _owner.StateCompleted += _applyState;\n}\n\nprivate void OnDisable()\n{\n    _owner.StateCompleted -= _applyState;\n}\n\nprivate void OnTriggerEnter2D(Collider2D other)\n{\n    _owner.Settle(_slot, other);\n}\n\nprivate void ApplyState(NativeArray<FallingItemState>.ReadOnly states)\n{\n    bool low = states[_slot].Phase == FallingPhase.Low;\n    if (low == _low) return;\n    _low = low;\n    _warning.SetActive(low);"
      },
      {
        "id": "input-events",
        "title": "输入事件驱动移动",
        "titleEn": "Drive movement from input events",
        "why": "输入回调只记录方向，没有输入时 Update 立即返回。阶段事件负责启用与停用输入。",
        "whyEn": "The input callback only records the axis, and Update returns at once without input. The stage event enables and disables the action.",
        "guide": "unity-csharp-rules.md#runtime-cost-rules",
        "focus": "if (_axis == 0f) return;",
        "check": "开始前按键不会移动篮子，篮子到达边界后停止。",
        "file": "examples/star-catch/Assets/Prefabs/StarCatch/Basket/BasketController.cs",
        "line": 15,
        "code": "private void OnEnable()\n{\n    _move.action.performed += ReadAxis;\n    _move.action.canceled += ReadAxis;\n    _run.StageChanged += ApplyStage;\n    if (didStart) ApplyStage(_run.Stage);\n}\n\nprivate void Start()\n{\n    ApplyStage(_run.Stage);\n}\n\nprivate void OnDisable()\n{\n    _run.StageChanged -= ApplyStage;\n    _move.action.performed -= ReadAxis;\n    _move.action.canceled -= ReadAxis;\n    _move.action.Disable();\n    _axis = 0f;\n}\n\nprivate void Update()\n{\n    if (_axis == 0f) return;\n    Vector3 position = transform.position;\n    float x = Mathf.Clamp(position.x + _axis * _config.BasketSpeed * Time.deltaTime, -_config.BasketHalfWidth, _config.BasketHalfWidth);\n    if (x == position.x) return;\n    position.x = x;\n    transform.position = position;\n}\n\nprivate void ReadAxis(InputAction.CallbackContext context)\n{\n    _axis = context.ReadValue<float>();\n}\n\nprivate void ApplyStage(GameStage stage)\n{\n    if (stage == GameStage.Playing)\n    {\n        _move.action.Enable();\n        return;\n    }\n\n    _move.action.Disable();\n    _axis = 0f;"
      },
      {
        "id": "hud-events",
        "title": "界面只在数值变化时刷新",
        "titleEn": "Refresh the HUD only on a change",
        "why": "HUD 在 OnEnable 订阅，在 Start 读取初始值，在 OnDisable 退订。文本只在事件到达时更新。",
        "whyEn": "The HUD subscribes in OnEnable, reads the first values in Start and unsubscribes in OnDisable. A label changes only when its event arrives.",
        "guide": "unity-lifecycle-and-serialization.md#frame-callbacks",
        "focus": "_start.clicked += _run.Begin;",
        "check": "分数、生命与最高分未变化时，标签文本不会被重新赋值。",
        "file": "examples/star-catch/Assets/Prefabs/StarCatch/Hud/StarCatchHudController.cs",
        "line": 19,
        "code": "private void OnEnable()\n{\n    VisualElement root = _document.rootVisualElement;\n    _score = root.Q<Label>(\"score\");\n    _lives = root.Q<Label>(\"lives\");\n    _best = root.Q<Label>(\"best\");\n    _title = root.Q<Label>(\"title\");\n    _panel = root.Q<VisualElement>(\"panel\");\n    _start = root.Q<Button>(\"start\");\n    _start.clicked += _run.Begin;\n    _run.StageChanged += ShowStage;\n    _run.ScoreChanged += ShowScore;\n    _run.LivesChanged += ShowLives;\n    _run.BestChanged += ShowBest;\n    if (didStart) Start();\n}\n\nprivate void Start()\n{\n    ShowStage(_run.Stage);\n    ShowScore(_run.Score);\n    ShowLives(_run.Lives);\n    ShowBest(_run.Best);\n}\n\nprivate void OnDisable()\n{\n    _start.clicked -= _run.Begin;\n    _run.StageChanged -= ShowStage;\n    _run.ScoreChanged -= ShowScore;\n    _run.LivesChanged -= ShowLives;\n    _run.BestChanged -= ShowBest;\n}\n\nprivate void ShowStage(GameStage stage)\n{\n    _panel.style.display = stage == GameStage.Playing ? DisplayStyle.None : DisplayStyle.Flex;\n    _title.text = stage == GameStage.GameOver ? \"Game Over\" : \"Star Catch\";\n}\n\nprivate void ShowScore(int score)\n{\n    _score.text = score.ToString();\n}\n\nprivate void ShowLives(int lives)\n{\n    _lives.text = lives.ToString();\n}\n\nprivate void ShowBest(int best)\n{\n    _best.text = best.ToString();"
      },
      {
        "id": "scene-binding",
        "title": "场景 Controller 交付场景引用",
        "titleEn": "Hand scene objects to the Manager",
        "why": "Manager 不序列化场景对象。场景 Controller 持有预制体与碰撞体，并在 Start 中交给 Manager。",
        "whyEn": "The Manager serializes no scene object. The scene Controller holds the prefab and the colliders and hands them over in Start.",
        "guide": "unity-game-code-structure-design.md#data",
        "focus": "FallingItemManager.Instance.Bind",
        "check": "更换预制体或碰撞体时，只需修改场景 Controller 上的引用。",
        "file": "examples/star-catch/Assets/Scripts/StarCatch/StarCatchSceneController.cs",
        "line": 5,
        "code": "public sealed class StarCatchSceneController : MonoBehaviour\n{\n    [SerializeField] private FallingItemController _itemPrefab;\n    [SerializeField] private Collider2D _basket;\n    [SerializeField] private Collider2D _floor;\n\n    private void Start()\n    {\n        FallingItemManager.Instance.Bind(_itemPrefab, _basket, _floor);\n    }\n}"
      }
    ]
  },
  {
    "id": "style",
    "rules": [
      {
        "id": "statement",
        "title": "短调用保持单行",
        "titleEn": "Keep short calls on one line",
        "why": "参数少且含义明确的调用写在一行，调用对象、方法与参数一眼可读。",
        "whyEn": "A call with a few clear arguments stays on one line, so the receiver, the method and the arguments read at a glance.",
        "guide": "unity-csharp-rules.md#c-style",
        "focus": "_animator.Play",
        "check": "表达式太长或工具有明确要求时，再按逻辑分行。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/ChargePulseController.cs",
        "line": 36,
        "code": "public void StartPulse()\n{\n    if (!isActiveAndEnabled || Stage != PulseStage.Recycled) return;\n    _animator.Play(_pulseStateHash, 0, 0f);\n    SetStage(PulseStage.Prepare);\n}"
      },
      {
        "id": "simple-property",
        "title": "自动属性单行声明",
        "titleEn": "Declare auto-properties on one line",
        "why": "Stage 对外只读、对内可写。get 与 private set 访问器写在同一行，可访问性一目了然。",
        "whyEn": "Stage is read-only to callers and writable inside the class. Keeping get and private set on one line shows the accessibility at the declaration.",
        "guide": "unity-csharp-rules.md#c-style",
        "focus": "private set",
        "check": "外部代码只能读取 Stage，不能绕过阶段切换逻辑。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/ChargePulseController.cs",
        "line": 16,
        "code": "[SerializeField] private Animator _animator;\n[SerializeField] private GameObject _visuals;\n[SerializeField] private ParticleSystem _sparks;\n\npublic PulseStage Stage { get; private set; }\npublic event Action<PulseStage> StageChanged;"
      },
      {
        "id": "checked-property",
        "title": "含校验的属性使用完整访问器",
        "titleEn": "Use a full property for validation",
        "why": "取值校验集中在 set 访问器，所有调用方遵循同一约束。",
        "whyEn": "Validation lives in the set accessor over a private backing field, so every caller is held to the same constraint.",
        "guide": "unity-csharp-rules.md#c-style",
        "focus": "value < 0",
        "check": "负数会被拒绝。校验失败时，原来的生命值保持不变。",
        "code": "private int _health;\npublic int Health\n{\n    get => _health;\n    set\n    {\n        if (value < 0) throw new ArgumentOutOfRangeException(nameof(value));\n        _health = value;\n    }\n}"
      },
      {
        "id": "guard",
        "title": "卫语句提前返回",
        "titleEn": "Return early with guard clauses",
        "why": "前置条件不满足时立即返回，主流程保持单层缩进。",
        "whyEn": "Return as soon as a precondition fails, so the main path stays at one level of indentation.",
        "guide": "unity-csharp-rules.md#c-style",
        "focus": "if (!isActive",
        "check": "停用或正在蓄力时再次点击，不能重播动画。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/ChargePulseController.cs",
        "line": 36,
        "code": "public void StartPulse()\n{\n    if (!isActiveAndEnabled || Stage != PulseStage.Recycled) return;\n    _animator.Play(_pulseStateHash, 0, 0f);\n    SetStage(PulseStage.Prepare);\n}"
      },
      {
        "id": "braces",
        "title": "多语句分支使用花括号",
        "titleEn": "Brace multi-statement branches",
        "why": "检测到重复单例时，销毁与返回必须同时执行。花括号明确分支的作用范围。",
        "whyEn": "When a duplicate singleton is found, Destroy and return must run together. Braces make the extent of the branch explicit.",
        "guide": "unity-csharp-rules.md#c-style",
        "focus": "Destroy(gameObject)",
        "check": "首次创建时仍能执行 Instance 赋值。",
        "file": "unity-code-skill/assets/Singleton.cs",
        "line": 11,
        "code": "public virtual void Awake()\n{\n    if (Instance != null && Instance != this)\n    {\n        Destroy(gameObject);\n        return;\n    }\n    Instance = (T)this;\n}"
      },
      {
        "id": "two-ways",
        "title": "互斥分支使用 if / else",
        "titleEn": "Use if / else for exclusive branches",
        "why": "两种结果互斥时使用 if / else，执行路径完整且互不重叠。",
        "whyEn": "When exactly one of two outcomes applies, if / else covers both paths without overlap.",
        "guide": "unity-csharp-rules.md#c-style",
        "focus": "else",
        "check": "解除暂停后从暂停处继续。",
        "code": "if (isPaused) music.Pause();\nelse music.UnPause();"
      },
      {
        "id": "switch",
        "title": "多状态映射使用 switch 表达式",
        "titleEn": "Map states with a switch expression",
        "why": "每个阶段只对应一个后继阶段。映射集中声明，其余情况由弃元模式统一处理。",
        "whyEn": "Each stage maps to exactly one successor. The mapping is declared in one place, and the discard pattern handles every other case.",
        "guide": "unity-csharp-rules.md#c-style",
        "focus": "Stage switch",
        "check": "最后的 _ 是匹配分支的通配符。检查每个可达阶段都有预期结果。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/ChargePulseController.cs",
        "line": 47,
        "code": "PulseStage nextStage = Stage switch\n{\n    PulseStage.Prepare => PulseStage.Preparing,\n    PulseStage.Preparing => PulseStage.Prepared,\n    PulseStage.Prepared => PulseStage.Releasing,\n    PulseStage.Releasing => PulseStage.Released,\n    PulseStage.Released => PulseStage.Retracting,\n    _ => PulseStage.Recycled\n};"
      },
      {
        "id": "type",
        "title": "优先使用显式类型",
        "titleEn": "Prefer explicit types",
        "why": "声明处直接给出 VisualElement 类型。匿名类型或类型名过长时使用 var。",
        "whyEn": "The declaration names VisualElement explicitly. Use var for anonymous types or when the type name is very long.",
        "guide": "unity-csharp-rules.md#c-style",
        "focus": "VisualElement root",
        "check": "读者无需打开属性定义，就能判断 root 可调用哪些方法。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/ChargePulseHudController.cs",
        "line": 15,
        "code": "private void OnEnable()\n{\n    VisualElement root = _document.rootVisualElement;\n    _chargeButton = root.Q<Button>(\"charge\");\n    _status = root.Q<Label>(\"status\");\n    _chargeButton.clicked += _pulse.StartPulse;\n    _pulse.StageChanged += ShowStage;\n    ShowStage(_pulse.Stage);\n}"
      },
      {
        "id": "private-fields",
        "title": "私有字段的命名与序列化",
        "titleEn": "Name and serialize private fields",
        "why": "字段保持 private，采用下划线前缀与完整单词命名，通过 [SerializeField] 暴露给 Inspector。",
        "whyEn": "Fields stay private, take an underscore prefix and whole words, and are exposed to the Inspector with [SerializeField].",
        "guide": "unity-csharp-rules.md#c-style",
        "focus": "private Animator",
        "check": "仅用于 Inspector 绑定的字段，无需开放公共写入或 internal 权限。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/ChargePulseController.cs",
        "line": 16,
        "code": "[SerializeField] private Animator _animator;\n[SerializeField] private GameObject _visuals;\n[SerializeField] private ParticleSystem _sparks;\n\npublic PulseStage Stage { get; private set; }\npublic event Action<PulseStage> StageChanged;\n\nprivate void OnEnable()\n{\n    _visuals.SetActive(true);\n    _animator.Play(_idleStateHash, 0, 0f);\n}"
      },
      {
        "id": "inline",
        "title": "单次使用的表达式直接内联",
        "titleEn": "Inline single-use expressions",
        "why": "布尔条件仅使用一次时，直接作为 SetEnabled 的参数传入，不引入中间变量。",
        "whyEn": "A Boolean condition used once is passed directly to SetEnabled, with no intermediate variable.",
        "guide": "unity-csharp-rules.md#c-style",
        "focus": "SetEnabled",
        "check": "当判断需要多处复用或独立验证时，再提取为有明确职责的方法。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/ChargePulseHudController.cs",
        "line": 31,
        "code": "private void ShowStage(PulseStage stage)\n{\n    switch (stage)\n    {\n        case PulseStage.Recycled:\n            _status.text = \"Ready\";\n            break;\n        case PulseStage.Releasing:\n        case PulseStage.Released:\n            _status.text = \"Releasing\";\n            break;\n        case PulseStage.Retracting:\n            _status.text = \"Recovering\";\n            break;\n        default:\n            _status.text = \"Charging\";\n            break;\n    }\n\n    _chargeButton.SetEnabled(stage == PulseStage.Recycled);\n}"
      },
      {
        "id": "direct",
        "title": "省略无逻辑的转发方法",
        "titleEn": "Omit pass-through methods",
        "why": "按钮事件直接订阅 StartPulse。仅转发参数的中间方法不增加行为，应省略。",
        "whyEn": "The button event subscribes to StartPulse directly. A method that only forwards the call adds no behavior and is left out.",
        "guide": "unity-csharp-rules.md#c-style",
        "focus": "_pulse.StartPulse",
        "check": "需要校验、转换、兼容旧接口时，保留提供这些行为的独立方法。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/ChargePulseHudController.cs",
        "line": 15,
        "code": "private void OnEnable()\n{\n    VisualElement root = _document.rootVisualElement;\n    _chargeButton = root.Q<Button>(\"charge\");\n    _status = root.Q<Label>(\"status\");\n    _chargeButton.clicked += _pulse.StartPulse;\n    _pulse.StageChanged += ShowStage;\n    ShowStage(_pulse.Stage);\n}\n\nprivate void OnDisable()\n{\n    _chargeButton.clicked -= _pulse.StartPulse;\n    _pulse.StageChanged -= ShowStage;\n}"
      },
      {
        "id": "own-results",
        "title": "异步结果必须由调用方接收",
        "titleEn": "Await async results in the caller",
        "why": "await 异步操作并以具名变量接收返回值，结果与异常均由调用方处理。",
        "whyEn": "Await the operation and bind its result to named variables, so the caller handles both the result and any exception.",
        "guide": "unity-csharp-rules.md#c-style",
        "focus": "await LoadProfileAsync",
        "check": "避免用 _ = 吞掉任务或用元组丢弃值。回到界面前还要核对请求是否仍然有效。",
        "code": "async Task RefreshProfileAsync()\n{\n    (Profile profile, int revision) = await LoadProfileAsync();\n    ShowProfile(profile, revision);\n}"
      },
      {
        "id": "initialized",
        "title": "已保证的依赖不重复判空",
        "titleEn": "Skip redundant null checks",
        "why": "RequireComponent 与 Awake 已保证依赖有效，后续回调直接使用，不再重复判空。",
        "whyEn": "RequireComponent and Awake already guarantee the dependency, so later callbacks use it without another null check.",
        "guide": "unity-csharp-rules.md#c-style",
        "focus": "_body.MovePosition",
        "check": "前提是组件依赖已保证，且存活期一致。可能被替换的外部对象仍需检查。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/StepMotionController.cs",
        "line": 15,
        "code": "private void Awake()\n{\n    _body = GetComponent<Rigidbody>();\n    _pose = transform;\n    enabled = false;\n}\n\nprivate void FixedUpdate()\n{\n    _body.MovePosition(_body.position + _velocity * Time.fixedDeltaTime);\n}"
      },
      {
        "id": "json",
        "title": "使用序列化器生成 JSON",
        "titleEn": "Build JSON with a serializer",
        "why": "引号与换行由 JsonUtility 统一转义，业务代码不手工拼接 JSON 文本。",
        "whyEn": "JsonUtility escapes quotes and line breaks. Application code never assembles JSON text by hand.",
        "guide": "unity-csharp-rules.md#prompt-strings-and-editor-controls",
        "focus": "JsonUtility.ToJson",
        "check": "解析后逐字比较，确认引号和真实换行都保留。",
        "file": "examples/charge-pulse/Assets/Editor/Tests/CodeCases.cs",
        "line": 195,
        "code": "const string answer = \"Ring \\\"A\\\"\\nblue\";\nPromptValue value = new PromptValue { answer = answer };\nstring promptBody = JsonUtility.ToJson(value);\nPromptValue decoded = JsonUtility.FromJson<PromptValue>(promptBody);\nAssert.That(decoded.answer, Is.EqualTo(answer));"
      },
      {
        "id": "editor-row",
        "title": "Editor 同行控件统一高度",
        "titleEn": "Match control heights in Editor rows",
        "why": "下拉框与按钮使用同一 singleLineHeight 和显式样式，避免默认尺寸不一致。",
        "whyEn": "The popup and the button share singleLineHeight and explicit styles, so their default sizes cannot differ.",
        "guide": "unity-csharp-rules.md#prompt-strings-and-editor-controls",
        "focus": "GUILayout.Height(height)",
        "check": "只在 Editor 程序集中使用。缩窄面板时检查两端仍能操作。",
        "code": "float height = EditorGUIUtility.singleLineHeight;\nusing (new EditorGUILayout.HorizontalScope())\n{\n    _index = EditorGUILayout.Popup(_index, _options, EditorStyles.popup, GUILayout.Height(height));\n    if (GUILayout.Button(\"Refresh\", EditorStyles.miniButton, GUILayout.Height(height))) RefreshOptions();\n}"
      },
      {
        "id": "try-scope",
        "title": "每个方法最多一个 try",
        "titleEn": "Use at most one try per method",
        "why": "try 仅包裹可能失败的文件读取，其余逻辑保留在外部，失败分支只记录一次。",
        "whyEn": "The try block wraps only the file read that can fail. Other logic stays outside it, and the failure path logs once.",
        "guide": "unity-csharp-rules.md#logs-and-exceptions",
        "focus": "File.ReadAllText",
        "check": "文件不存在时返回 null，其他类型的异常继续向上抛出。",
        "code": "private static string Read(string path)\n{\n    try\n    {\n        return File.ReadAllText(path);\n    }\n    catch (IOException error)\n    {\n        Debug.LogWarning($\"[Settings] {error.Message}\");\n        return null;\n    }\n}"
      }
    ]
  },
  {
    "id": "structure",
    "rules": [
      {
        "id": "one-writer",
        "title": "单一状态写入入口",
        "titleEn": "Change state through a single method",
        "why": "阶段变更统一经由 SetStage。写入完成后再发布通知，订阅者读取到的始终是新值。",
        "whyEn": "Every stage change goes through SetStage. It assigns the value before raising the event, so subscribers always read the new stage.",
        "guide": "unity-game-code-structure-design.md#ownership",
        "focus": "Stage = stage",
        "check": "重复写同一个阶段不发通知，接收者读到的已经是新值。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/ChargePulseController.cs",
        "line": 72,
        "code": "private void SetStage(PulseStage stage)\n{\n    if (Stage == stage) return;\n    Stage = stage;\n    StageChanged?.Invoke(stage);\n}"
      },
      {
        "id": "controller",
        "title": "Controller 负责局部表现",
        "titleEn": "Keep presentation in the Controller",
        "why": "释放阶段播放粒子，回收阶段清理粒子并恢复待机动画，状态与表现由同一对象维护。",
        "whyEn": "The Releasing stage plays the particles. The Recycled stage clears them and restores the idle animation, so one object owns both the state and its presentation.",
        "guide": "unity-game-code-structure-design.md#ownership",
        "focus": "_sparks.Stop",
        "check": "回收再启用，不应残留上一轮的粒子。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/ChargePulseController.cs",
        "line": 58,
        "code": "switch (nextStage)\n{\n    case PulseStage.Releasing:\n        _sparks.Play(false);\n        break;\n    case PulseStage.Recycled:\n        _sparks.Stop(false, ParticleSystemStopBehavior.StopEmittingAndClear);\n        _animator.Play(_idleStateHash, 0, 0f);\n        break;\n}"
      },
      {
        "id": "manager",
        "title": "Manager 管理共享生命周期",
        "titleEn": "Let a Manager own shared lifetimes",
        "why": "多个界面共用一份声音设置时，由单例组件创建并持有唯一实例。",
        "whyEn": "When several screens share one set of audio settings, a singleton component creates and holds the only instance.",
        "guide": "unity-game-code-structure-design.md#singleton-managers",
        "focus": "CreateInstance",
        "check": "先调用基类，再检查是否为保留实例。两个 Manager 不能各建一份设置。",
        "file": "unity-code-skill/references/unity-game-code-structure-design.md",
        "line": 35,
        "code": "public override void Awake()\n{\n    base.Awake();\n    if (Instance != this) return;\n    _settings = ScriptableObject.CreateInstance<SOAudioPreferences>();\n}"
      },
      {
        "id": "release-owner",
        "title": "单例仅清理自身引用",
        "titleEn": "Clear Instance only from its owner",
        "why": "重复实例销毁时同样触发 OnDestroy。清空前先校验引用，防止误清有效实例。",
        "whyEn": "A destroyed duplicate also receives OnDestroy. Compare Instance with this before clearing it, so the live instance is never cleared by mistake.",
        "guide": "unity-game-code-structure-design.md#singleton-managers",
        "focus": "Instance == this",
        "check": "先销毁重复对象，再销毁原对象。只有第二次才应清空 Instance。",
        "file": "unity-code-skill/assets/Singleton.cs",
        "line": 21,
        "code": "public virtual void OnDestroy()\n{\n    if (Instance == this) Instance = null;\n}"
      },
      {
        "id": "observer",
        "title": "观察者模式解耦发布者与订阅者",
        "titleEn": "Decouple with the observer pattern",
        "why": "HUD 与音效各自订阅状态变更，发布者不依赖具体表现组件。",
        "whyEn": "The HUD and the audio cue each subscribe to the stage change. The publisher depends on neither presentation component.",
        "guide": "unity-game-code-structure-design.md#patterns",
        "focus": "+= PlayCue",
        "check": "只有一个直接调用者时可以直接调用。重复开关界面后，每个读者仍只收到一次。",
        "code": "private void OnEnable()\n{\n    _pulse.StageChanged += ShowStage;\n    _pulse.StageChanged += PlayCue;\n}\n\nprivate void OnDisable()\n{\n    _pulse.StageChanged -= ShowStage;\n    _pulse.StageChanged -= PlayCue;\n}"
      },
      {
        "id": "factory",
        "title": "工厂方法统一对象创建",
        "titleEn": "Create objects in a factory method",
        "why": "预制体选择与所有者绑定集中在同一入口，调用方只提供类型与发射者。",
        "whyEn": "Prefab selection and owner binding live in one method. Callers supply only the shot type and the owner.",
        "guide": "unity-game-code-structure-design.md#patterns",
        "focus": "shot.Bind(owner)",
        "check": "示例只有冰、火两种弹丸。预制体若在启用时读取 owner，应在激活前完成绑定。",
        "code": "Projectile Spawn(ShotType type, Actor owner)\n{\n    Projectile prefab = type == ShotType.Ice ? _ice : _fire;\n    Projectile shot = Instantiate(prefab);\n    shot.Bind(owner);\n    return shot;\n}"
      },
      {
        "id": "command",
        "title": "命令队列支持确定性回放",
        "titleEn": "Use commands for deterministic replay",
        "why": "每条命令连同其生效的 tick 一并入队，消费端按 tick 顺序执行，回放结果保持一致。",
        "whyEn": "Each command is enqueued with the tick it applies to. The consumer executes commands in tick order, so a replay produces the same result.",
        "guide": "unity-game-code-structure-design.md#patterns",
        "focus": "_commands.Peek().Tick",
        "check": "这个队列要求输入已按时刻排序。只执行到期命令，并保留同一时刻的输入顺序。",
        "code": "_commands.Enqueue(new MoveCommand(tick, direction));\nwhile (_commands.Count > 0 && _commands.Peek().Tick <= currentTick)\n{\n    MoveCommand command = _commands.Dequeue();\n    Move(command.Direction);\n}"
      },
      {
        "id": "state",
        "title": "状态模式管理进入与退出",
        "titleEn": "Use the state pattern for Enter and Exit",
        "why": "状态具有独立的进入与清理逻辑时，由统一的切换方法依次调用 Exit 与 Enter。",
        "whyEn": "When states have their own entry and cleanup logic, one transition method calls Exit on the old state and then Enter on the new one.",
        "guide": "unity-game-code-structure-design.md#patterns",
        "focus": "_current?.Exit()",
        "check": "前提是 next 非空且回调不会重入。简单阶段映射仍可用 enum 和 switch。",
        "code": "void ChangeState(IActorState next)\n{\n    if (ReferenceEquals(_current, next)) return;\n    _current?.Exit();\n    _current = next;\n    _current.Enter();\n}"
      },
      {
        "id": "prototype",
        "title": "复制时隔离可变集合",
        "titleEn": "Copy mutable collections when cloning",
        "why": "副本需要独立修改时，为每个对象复制其持有的可变集合，避免共享引用。",
        "whyEn": "A copy that will be modified independently gets its own list. A shared reference would let one object change the other.",
        "guide": "unity-game-code-structure-design.md#patterns",
        "focus": "new List<int>",
        "check": "改动副本中的槽位后，原对象不变。若元素是可变引用类型，另行确认是否需要逐项复制。",
        "code": "SpellLoadout Copy()\n{\n    return new SpellLoadout { Slots = new List<int>(Slots) };\n}"
      }
    ]
  },
  {
    "id": "lifecycle",
    "rules": [
      {
        "id": "start",
        "title": "Start 读取外部依赖",
        "titleEn": "Read other objects in Start",
        "why": "同场景对象在 Awake 完成自身初始化，跨对象读取延后到 Start。",
        "whyEn": "Objects in the same scene finish their own setup in Awake. Reads across objects wait until Start.",
        "guide": "unity-lifecycle-and-serialization.md#callback-ownership",
        "focus": "ShowHealth",
        "check": "动态加载或延迟激活的对象要显式绑定，不能猜测两个 Start 的先后。",
        "code": "private void Start()\n{\n    ShowHealth(_player.Health);\n}"
      },
      {
        "id": "subscription",
        "title": "事件订阅与退订成对",
        "titleEn": "Pair subscribe with unsubscribe",
        "why": "OnEnable 订阅，OnDisable 从同一发布者退订相同方法，防止重复响应。",
        "whyEn": "Subscribe in OnEnable and remove the same handler from the same publisher in OnDisable, so no event is handled twice.",
        "guide": "unity-lifecycle-and-serialization.md#callback-ownership",
        "focus": "_pulse.StageChanged -=",
        "check": "连续启停三次，再点击一次，业务处理和界面响应都应只发生一次。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/ChargePulseHudController.cs",
        "line": 15,
        "code": "private void OnEnable()\n{\n    VisualElement root = _document.rootVisualElement;\n    _chargeButton = root.Q<Button>(\"charge\");\n    _status = root.Q<Label>(\"status\");\n    _chargeButton.clicked += _pulse.StartPulse;\n    _pulse.StageChanged += ShowStage;\n    ShowStage(_pulse.Stage);\n}\n\nprivate void OnDisable()\n{\n    _chargeButton.clicked -= _pulse.StartPulse;\n    _pulse.StageChanged -= ShowStage;\n}"
      },
      {
        "id": "fixed",
        "title": "FixedUpdate 推进物理运动",
        "titleEn": "Move rigidbodies in FixedUpdate",
        "why": "刚体位移按速度乘以 fixedDeltaTime 计算，并在 FixedUpdate 中通过 MovePosition 提交。",
        "whyEn": "The displacement is velocity multiplied by fixedDeltaTime, applied with MovePosition in FixedUpdate.",
        "guide": "unity-lifecycle-and-serialization.md#frame-callbacks",
        "focus": "Time.fixedDeltaTime",
        "check": "示例跟随物理时钟。输入采样与物理推进可以使用不同的节奏。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/StepMotionController.cs",
        "line": 22,
        "code": "private void FixedUpdate()\n{\n    _body.MovePosition(_body.position + _velocity * Time.fixedDeltaTime);\n}"
      },
      {
        "id": "deadline",
        "title": "取消未触发的定时任务",
        "titleEn": "Cancel pending scheduled callbacks",
        "why": "保留 UI Toolkit 调度项的引用，界面提前关闭时调用 Pause 取消待执行的回调。",
        "whyEn": "Keep the UI Toolkit scheduled item. If the screen closes early, Pause cancels the callback that has not run yet.",
        "guide": "unity-lifecycle-and-serialization.md#frame-callbacks",
        "focus": "canceled.Pause",
        "check": "触发时间到达后，取消的回调不应再增加计数。",
        "file": "examples/charge-pulse/Assets/Editor/Tests/UiCases.cs",
        "line": 33,
        "code": "int deadlines = 0;\nroot.schedule.Execute(() => deadlines++).StartingIn(1);\nIVisualElementScheduledItem canceled = root.schedule.Execute(() => deadlines++).StartingIn(1);\ncanceled.Pause();\nAssert.That(deadlines, Is.Zero);"
      }
    ]
  },
  {
    "id": "data",
    "rules": [
      {
        "id": "rename",
        "title": "重命名字段时保留序列化数据",
        "titleEn": "Preserve serialized data on rename",
        "why": "_indicator 重命名为 _marker，通过 FormerlySerializedAs 保留预制体中已保存的引用。",
        "whyEn": "_indicator is renamed to _marker. FormerlySerializedAs keeps the reference already saved in the prefab.",
        "guide": "unity-lifecycle-and-serialization.md#serialization-and-authored-data",
        "focus": "FormerlySerializedAs",
        "check": "重新导入旧版 Physics.prefab，确认 _marker 仍指向子物体 Marker。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/StepMotionController.cs",
        "line": 1,
        "code": "using UnityEngine;\nusing UnityEngine.Serialization;\n\nnamespace Qin.UnitySamples\n{\n    [RequireComponent(typeof(Rigidbody))]\n    public sealed class StepMotionController : MonoBehaviour\n    {\n        [FormerlySerializedAs(\"_indicator\")]\n        [SerializeField] private Transform _marker;\n        private Rigidbody _body;\n        private Transform _pose;\n        private Vector3 _velocity;"
      },
      {
        "id": "asset-edit",
        "title": "通过 SerializedObject 修改资产",
        "titleEn": "Edit assets through SerializedObject",
        "why": "编辑器工具以 SerializedObject 提交修改，Unity 记录序列化变更后再写入磁盘。",
        "whyEn": "Editor tools apply changes through SerializedObject. Unity records the serialized change before the asset is written to disk.",
        "guide": "unity-lifecycle-and-serialization.md#serialization-and-authored-data",
        "focus": "ApplyModifiedProperties",
        "check": "仅在 Editor 中使用。重新导入同一个资产并读回音量。",
        "code": "SerializedObject serialized = new SerializedObject(asset);\nserialized.FindProperty(\"_volume\").floatValue = 0.75f;\nif (serialized.ApplyModifiedProperties()) AssetDatabase.SaveAssetIfDirty(asset);"
      },
      {
        "id": "session",
        "title": "每局创建独立的运行时副本",
        "titleEn": "Instantiate a runtime copy per session",
        "why": "开局时从默认资产实例化钱包数据，供本局共享，结束时销毁副本。",
        "whyEn": "Each session instantiates its wallet data from the default asset, shares that copy for the session and destroys it at the end.",
        "guide": "scriptableobject-data-contracts.md#design-and-review-a-data-owner",
        "focus": "Instantiate(_defaults)",
        "check": "重新开局应恢复默认余额。外部资产引用仍可能共享，修改前要确认归属。",
        "code": "private void Awake()\n{\n    _wallet = Instantiate(_defaults);\n}\n\nprivate void OnDestroy()\n{\n    if (_wallet != null) Destroy(_wallet);\n}"
      },
      {
        "id": "so-save",
        "title": "数据对象封装持久化规则",
        "titleEn": "Encapsulate persistence in data objects",
        "why": "音量统一通过属性读写，LocalFile 模式据此识别变更，并在保存点写入。",
        "whyEn": "Volume is read and written only through its property. LocalFile mode detects changes from those writes and saves them at a checkpoint.",
        "guide": "unity-lifecycle-and-serialization.md#scriptableobject-local-files",
        "focus": "Write(ref _volume",
        "check": "音量限制在 0 到 1。更改后先读取当前值，再关闭并重开同一槽位核对落盘结果。",
        "file": "unity-code-skill/references/unity-lifecycle-and-serialization.md",
        "line": 54,
        "code": "public sealed class SOAudioPreferences : SODataController\n{\n    [SerializeField] private float _volume = 1f;\n    public override SODataMode? RequiredMode => SODataMode.LocalFile;\n    protected override string LegacyFileName => \"audio-preferences.json\";\n    public float Volume { get => Read(ref _volume); set => Write(ref _volume, Mathf.Clamp01(value)); }\n}"
      },
      {
        "id": "checkpoint",
        "title": "声明保存与刷新时机",
        "titleEn": "Declare when data saves and refreshes",
        "why": "各数据域通过 Checkpoint 与 Refresh 标志声明保存与刷新事件，由生命周期组件统一执行。",
        "whyEn": "Each data domain declares its save and refresh events with Checkpoint and Refresh flags. One lifecycle component carries them out.",
        "guide": "so-data-controller.md#batch-whole-file-saves",
        "focus": "Checkpoint.Pause",
        "check": "暂停、失焦、退出可能接连发生。用同一绑定协调保存，避免重复提交。",
        "file": "unity-code-skill/assets/script/SODataController/SODataLifecycle.cs",
        "line": 18,
        "code": "public SODataController data;\npublic Checkpoint saveOn = Checkpoint.Pause | Checkpoint.LostFocus | Checkpoint.Quit;\npublic Refresh refreshOn = Refresh.Resume | Refresh.GainedFocus;\n[NonSerialized] public Task<bool> saving;"
      },
      {
        "id": "shutdown",
        "title": "使用 finally 保证资源释放",
        "titleEn": "Release resources in finally",
        "why": "无论 CloseData 是否抛出异常，运行时副本的销毁与基类清理均会执行。",
        "whyEn": "Whether or not CloseData throws, the runtime copy is destroyed and the base class cleanup runs.",
        "guide": "unity-game-code-structure-design.md#singleton-managers",
        "focus": "finally",
        "check": "模拟保存异常，确认清理仍执行，异常也能被观察到。",
        "file": "unity-code-skill/references/unity-game-code-structure-design.md",
        "line": 42,
        "code": "public override void OnDestroy()\n{\n    try\n    {\n        if (_settings != null) _settings.CloseData();\n    }\n    finally\n    {\n        if (_settings != null) Destroy(_settings);\n        base.OnDestroy();\n    }\n}"
      }
    ]
  },
  {
    "id": "async",
    "rules": [
      {
        "id": "async-owner",
        "title": "await 之后校验生命周期",
        "titleEn": "Recheck lifetime after await",
        "why": "已取消的操作仍可能返回结果。取消分支释放自身收到的数组后立即返回。",
        "whyEn": "A canceled operation can still return a result. The cancellation branch disposes the array it received and returns at once.",
        "guide": "runtime-resources-and-gc.md#own-acquisition-and-release",
        "focus": "lifetime.IsCancellationRequested",
        "check": "让新请求先完成，旧请求后完成。新值应保持可见，旧数组应释放一次。",
        "file": "examples/charge-pulse/Assets/Editor/Tests/CodeCases.cs",
        "line": 177,
        "code": "async Task Publish(Task<NativeArray<int>> read, CancellationToken lifetime)\n{\n    NativeArray<int> result = await read;\n    if (lifetime.IsCancellationRequested)\n    {\n        result.Dispose();\n        discarded++;\n        return;\n    }\n\n    if (current.IsCreated) current.Dispose();\n    current = result;\n}"
      },
      {
        "id": "main-thread",
        "title": "在主线程访问 Unity 对象",
        "titleEn": "Access Unity objects on the main thread",
        "why": "后台线程仅处理普通数据。切回主线程后先校验取消状态与请求编号，再更新界面。",
        "whyEn": "The background thread works on plain data only. Back on the main thread, check cancellation and the request ID before updating the UI.",
        "guide": "unity-lifecycle-and-serialization.md#async-and-main-thread-safety",
        "focus": "MainThreadAsync",
        "check": "适用于支持 Unity Awaitable 的版本。后台计算不能访问 Unity 对象，停用时要取消或更新编号。",
        "code": "private async Awaitable ApplyAsync(int request, CancellationToken token)\n{\n    await Awaitable.BackgroundThreadAsync();\n    int score = CalculateScore();\n    await Awaitable.MainThreadAsync();\n    if (token.IsCancellationRequested || request != _request) return;\n    _label.text = score.ToString();\n}"
      },
      {
        "id": "fail-clean",
        "title": "初始化失败时回滚绑定",
        "titleEn": "Roll back bindings on failure",
        "why": "任一绑定失败时撤销已建立的绑定，停用组件并重新抛出原始异常。",
        "whyEn": "If any binding fails during initialization, release the bindings already made, disable the component and rethrow the original exception.",
        "guide": "runtime-resources-and-gc.md#own-acquisition-and-release",
        "focus": "ReleaseBindings",
        "check": "这是 try 之后的 catch 分支。让中间一次绑定失败，确认之前的注册已经解除。",
        "file": "unity-code-skill/assets/script/SODataController/SODataLifecycle.cs",
        "line": 51,
        "code": "catch\n{\n    ReleaseBindings();\n    enabled = false;\n    throw;\n}"
      },
      {
        "id": "retire",
        "title": "先清空句柄字段再释放资源",
        "titleEn": "Clear the handle field before releasing",
        "why": "停用时先清空当前句柄。未完成的加载由其完成回调负责释放。",
        "whyEn": "OnDisable clears the current handle first. A load still in progress is released by its own completion callback.",
        "guide": "runtime-resources-and-gc.md#own-acquisition-and-release",
        "focus": "_lease = null",
        "check": "停用后立刻重新启用。第一次加载的回调不能清空第二次的句柄。",
        "file": "examples/charge-pulse/integrations/AddressableViewController.cs",
        "line": 20,
        "code": "private void OnDisable()\n{\n    AsyncOperationHandle<GameObject>? previous = _lease;\n    _lease = null;\n    if (!previous.HasValue || !previous.Value.IsDone) return;\n    AsyncOperationHandle<GameObject> lease = previous.Value;\n    lease.Completed -= OnLoaded;\n    Retire(lease);\n}"
      },
      {
        "id": "identity",
        "title": "仅激活当前请求的实例",
        "titleEn": "Activate only the current request",
        "why": "加载完成后比对句柄，仅当加载成功且句柄仍为当前请求时激活实例。",
        "whyEn": "The completion callback compares handles. The instance is activated only when the load succeeded and the handle is still the current request.",
        "guide": "runtime-resources-and-gc.md#own-acquisition-and-release",
        "focus": "_lease.Value.Equals",
        "check": "预制体初始应为未激活状态。取消后到达的实例直接退役。",
        "file": "examples/charge-pulse/integrations/AddressableViewController.cs",
        "line": 30,
        "code": "private void OnLoaded(AsyncOperationHandle<GameObject> lease)\n{\n    lease.Completed -= OnLoaded;\n    if (_lease.HasValue && _lease.Value.Equals(lease))\n    {\n        if (lease.Status == AsyncOperationStatus.Succeeded)\n        {\n            lease.Result.SetActive(true);\n            return;\n        }\n        _lease = null;\n        Debug.LogException(lease.OperationException, this);\n    }\n    Retire(lease);\n}"
      },
      {
        "id": "release",
        "title": "按获取方式选择释放接口",
        "titleEn": "Pair each release with its acquisition",
        "why": "Addressables 实例化成功时调用 ReleaseInstance，失败时释放操作句柄。",
        "whyEn": "A successful Addressables instantiation is released with ReleaseInstance. A failed one releases the operation handle.",
        "guide": "runtime-resources-and-gc.md#own-acquisition-and-release",
        "focus": "Addressables.ReleaseInstance",
        "check": "同一笔获取只释放一次。复制一个句柄不会增加新的所有权。",
        "file": "examples/charge-pulse/integrations/AddressableViewController.cs",
        "line": 46,
        "code": "private static void Retire(AsyncOperationHandle<GameObject> lease)\n{\n    if (lease.Status == AsyncOperationStatus.Succeeded)\n    {\n        lease.Result.SetActive(false);\n        Addressables.ReleaseInstance(lease);\n        return;\n    }\n    Addressables.Release(lease);\n}"
      }
    ]
  },
  {
    "id": "sql",
    "rules": [
      {
        "id": "order-key",
        "title": "以订单号作为主键",
        "titleEn": "Use the order ID as the primary key",
        "why": "稳定的订单号唯一标识一笔奖励，重复请求命中同一行，金额字段约束为非空。",
        "whyEn": "A stable order ID identifies one grant, so a repeated request reaches the same row. The amount column is declared NOT NULL.",
        "guide": "casebook",
        "focus": "PRIMARY KEY",
        "check": "示例调用方还会拒绝空订单号和小于 1 的金额。这是本地诊断账本。",
        "file": "examples/charge-pulse/inspection/evidence_cases.py",
        "line": 58,
        "language": "SQL",
        "code": "CREATE TABLE IF NOT EXISTS grant_log (order_id TEXT PRIMARY KEY, amount INTEGER NOT NULL)"
      },
      {
        "id": "retry",
        "title": "幂等写入防止重复发放",
        "titleEn": "Make inserts idempotent",
        "why": "订单号与金额以参数绑定。主键冲突时忽略插入，随后读取已存金额进行校验。",
        "whyEn": "The order ID and the amount are bound as parameters. On a primary key conflict the insert does nothing, and the stored amount is then read back for verification.",
        "guide": "casebook",
        "focus": "ON CONFLICT",
        "check": "第一次确认失败后，用相同订单号重试。两次确认尝试只应记一笔 10。",
        "file": "examples/charge-pulse/inspection/evidence_cases.py",
        "line": 59,
        "language": "SQL",
        "code": "INSERT INTO grant_log VALUES (?, ?) ON CONFLICT(order_id) DO NOTHING"
      },
      {
        "id": "parameters",
        "title": "使用参数化查询",
        "titleEn": "Use parameterized queries",
        "why": "订单号通过占位符传入，特殊字符不参与 SQL 解析。",
        "whyEn": "The order ID is passed through a placeholder, so its characters are never parsed as SQL.",
        "guide": "casebook",
        "focus": "order_id = ?",
        "check": "用带单引号的订单号插入并查询，结果应与原值一一对应。",
        "file": "examples/charge-pulse/inspection/evidence_cases.py",
        "line": 60,
        "language": "SQL",
        "code": "SELECT amount FROM grant_log WHERE order_id = ?"
      },
      {
        "id": "conflict",
        "title": "校验同一订单的金额一致性",
        "titleEn": "Verify the amount on a repeated order",
        "why": "插入被忽略后，比对已存金额与请求金额，不一致时向调用方抛出异常。",
        "whyEn": "After an ignored insert, compare the stored amount with the requested one and raise an error to the caller if they differ.",
        "guide": "casebook",
        "focus": "stored != (amount,)",
        "check": "先写入 10，再用同一订单提交 12。原金额仍为 10，且不得发出新确认。",
        "file": "examples/charge-pulse/inspection/evidence_cases.py",
        "line": 60,
        "language": "Python",
        "code": "stored = database.execute(\"SELECT amount FROM grant_log WHERE order_id = ?\", (order_id,)).fetchone()\nif stored != (amount,):\n    raise ValueError(\"The order ID was already committed with a different amount.\")"
      },
      {
        "id": "commit",
        "title": "事务提交后再确认",
        "titleEn": "Confirm only after the commit",
        "why": "事务提交后重新读取该记录，金额一致时才调用确认函数。",
        "whyEn": "After the transaction commits, the row is read back. The confirm function is called only when the amount matches.",
        "guide": "casebook",
        "focus": "confirm(order_id)",
        "check": "让确认函数用独立连接读取记录并在第一次抛错。重试只补确认，不能再发奖。",
        "file": "examples/charge-pulse/inspection/evidence_cases.py",
        "line": 56,
        "language": "Python",
        "code": "with closing(sqlite3.connect(ledger)) as database:\n    with database:\n        database.execute(\"CREATE TABLE IF NOT EXISTS grant_log (order_id TEXT PRIMARY KEY, amount INTEGER NOT NULL)\")\n        database.execute(\"INSERT INTO grant_log VALUES (?, ?) ON CONFLICT(order_id) DO NOTHING\", (order_id, amount))\n        stored = database.execute(\"SELECT amount FROM grant_log WHERE order_id = ?\", (order_id,)).fetchone()\n        if stored != (amount,):\n            raise ValueError(\"The order ID was already committed with a different amount.\")\n    persisted = database.execute(\"SELECT amount FROM grant_log WHERE order_id = ?\", (order_id,)).fetchone()\n    if persisted != (amount,):\n        raise ValueError(\"The committed reward could not be read back.\")\nconfirm(order_id)"
      }
    ]
  },
  {
    "id": "frame",
    "rules": [
      {
        "id": "awake",
        "title": "空闲组件默认停用 Update",
        "titleEn": "Disable Update on idle components",
        "why": "Awake 缓存 Transform 并将 enabled 设为 false，无动画请求时不产生逐帧回调开销。",
        "whyEn": "Awake caches the Transform and sets enabled to false. Until an animation is requested, the component costs no per-frame callback.",
        "guide": "unity-lifecycle-and-serialization.md#callback-ownership",
        "focus": "_visual = transform",
        "check": "初始状态没有动画请求，保持 Update 停止。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/TimedRevealController.cs",
        "line": 14,
        "code": "private void Awake()\n{\n    _visual = transform;\n    enabled = false;\n}"
      },
      {
        "id": "update",
        "title": "动画结束后停用 Update",
        "titleEn": "Disable Update when the animation ends",
        "why": "进度到达 1 后将 enabled 设为 false，组件不再参与逐帧调度。",
        "whyEn": "Once progress reaches 1, enabled is set to false and Unity stops calling Update on the component.",
        "guide": "unity-lifecycle-and-serialization.md#frame-callbacks",
        "focus": "enabled = false",
        "check": "这里使用不受 timeScale 影响的时间。暂停时是否继续动画由游戏需求决定。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/TimedRevealController.cs",
        "line": 20,
        "code": "private void Update()\n{\n    _progress = Mathf.Clamp01((Time.unscaledTime - _startedAt) / _duration);\n    _visual.localScale = Vector3.one * Mathf.SmoothStep(_from, _target, _progress);\n    if (_progress >= 1f) enabled = false;\n}"
      },
      {
        "id": "admission",
        "title": "目标未变化时跳过动画",
        "titleEn": "Skip animation to an unchanged target",
        "why": "时长为零或已处于目标值时直接返回，避免启动无效的逐帧更新。",
        "whyEn": "A zero duration or a value already at the target returns immediately, so no per-frame update starts for nothing.",
        "guide": "unity-lifecycle-and-serialization.md#frame-callbacks",
        "focus": "Mathf.Approximately",
        "check": "零时长、重复请求都应落在正确终点，并保持回调停用。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/TimedRevealController.cs",
        "line": 29,
        "code": "Vector3 current = _visual.localScale;\nif (duration <= 0f || Mathf.Approximately(current.x, target))\n{\n    Vector3 endpoint = Vector3.one * target;\n    if (!current.Equals(endpoint)) _visual.localScale = endpoint;\n    enabled = false;\n    return;\n}"
      },
      {
        "id": "late",
        "title": "姿态未变化时跳过 Transform 写入",
        "titleEn": "Skip unchanged Transform writes",
        "why": "LateUpdate 先比较位置与旋转，仅在姿态变化时调用 SetPositionAndRotation。",
        "whyEn": "LateUpdate compares position and rotation first and calls SetPositionAndRotation only when the pose has changed.",
        "guide": "unity-lifecycle-and-serialization.md#frame-callbacks",
        "focus": "SetPositionAndRotation",
        "check": "停止移动后不再写相同姿态。若依赖另一个 LateUpdate，仍要明确执行顺序。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/StepMotionController.cs",
        "line": 27,
        "code": "private void LateUpdate()\n{\n    if (_marker.position == _pose.position && _marker.rotation == _pose.rotation) return;\n    _marker.SetPositionAndRotation(_pose.position, _pose.rotation);\n}"
      },
      {
        "id": "cooldown",
        "title": "冷却按截止时间判断",
        "titleEn": "Check cooldowns against a timestamp",
        "why": "记录下次可用时间，仅在请求时比较一次，无需逐帧递减计时器。",
        "whyEn": "Store the time of the next allowed use and compare once per request. No timer is decremented every frame.",
        "guide": "unity-lifecycle-and-serialization.md#frame-callbacks",
        "focus": "Time.time < _nextFire",
        "check": "连续请求两次，第二次应被拒绝。暂停恢复后按游戏时钟继续计时。",
        "code": "public bool TryFire()\n{\n    if (Time.time < _nextFire) return false;\n    _nextFire = Time.time + _interval;\n    return true;\n}"
      },
      {
        "id": "countdown",
        "title": "倒计时仅在秒数变化时刷新",
        "titleEn": "Refresh the countdown once per second",
        "why": "显示值未变化时直接返回，每秒只格式化并写入一次文本。",
        "whyEn": "Update returns while the displayed value is unchanged, so the text is formatted and assigned once per second.",
        "guide": "unity-lifecycle-and-serialization.md#frame-callbacks",
        "focus": "seconds == _shown",
        "check": "跨越整秒时文本更新一次，同一秒内不再写入。",
        "code": "private void Update()\n{\n    int seconds = Mathf.CeilToInt(_endsAt - Time.time);\n    if (seconds == _shown) return;\n    _shown = seconds;\n    _label.text = seconds.ToString();\n}"
      },
      {
        "id": "sort",
        "title": "数据变更后才重新排序",
        "titleEn": "Sort only after the data changes",
        "why": "新增单位时标记失效，使用前重排一次。数据不变时不重复排序。",
        "whyEn": "Adding a unit marks the order as stale, and the list is sorted once before its next use. Unchanged data is not sorted again.",
        "guide": "unity-lifecycle-and-serialization.md#frame-callbacks",
        "focus": "if (_sorted)",
        "check": "连续读取两次只排序一次。速度相同的单位需要额外的次序规则。",
        "code": "public void Add(Unit unit)\n{\n    _units.Add(unit);\n    _sorted = false;\n}\n\npublic List<Unit> InOrder()\n{\n    if (_sorted) return _units;\n    _units.Sort(_bySpeed);\n    _sorted = true;\n    return _units;\n}"
      },
      {
        "id": "nearby",
        "title": "使用空间网格缩小查询范围",
        "titleEn": "Narrow queries with a spatial grid",
        "why": "仅查询周围九个格子内的敌人，再做精确距离判断，避免与全部对象逐一比较。",
        "whyEn": "Only enemies in the nine surrounding cells are tested for exact distance, which avoids a comparison against every object.",
        "guide": "unity-lifecycle-and-serialization.md#frame-callbacks",
        "focus": "_grid.TryGetValue",
        "check": "检索半径不得超过网格边长。跨越网格边界时，结果应与全量检索一致。",
        "code": "for (int x = cell.x - 1; x <= cell.x + 1; x++)\n{\n    for (int y = cell.y - 1; y <= cell.y + 1; y++)\n    {\n        Vector2Int key = new Vector2Int(x, y);\n        if (_grid.TryGetValue(key, out List<Enemy> near)) AddInRange(near, center, hits);\n    }\n}"
      },
      {
        "id": "stagger",
        "title": "可延后的工作分帧处理",
        "titleEn": "Spread deferrable work across frames",
        "why": "每帧只处理队列中的一项，队列清空后停用 Update，避免开销集中在单帧。",
        "whyEn": "Update processes one queued item per frame and disables itself when the queue is empty, so the cost never lands in a single frame.",
        "guide": "unity-lifecycle-and-serialization.md#frame-callbacks",
        "focus": "_pending.Dequeue()",
        "check": "组件初始为停用状态。仅适用于允许延迟的工作，并确认最长等待帧数可接受。",
        "code": "public void Request(Chunk chunk)\n{\n    _pending.Enqueue(chunk);\n    enabled = true;\n}\n\nprivate void Update()\n{\n    Rebuild(_pending.Dequeue());\n    if (_pending.Count == 0) enabled = false;\n}"
      }
    ]
  },
  {
    "id": "cache",
    "rules": [
      {
        "id": "component",
        "title": "缓存组件引用",
        "titleEn": "Cache component references",
        "why": "GetComponent 仅在 Awake 执行一次，物理步直接使用已保存的引用。",
        "whyEn": "GetComponent runs once in Awake. The physics step uses the stored reference.",
        "guide": "allocation-and-ownership-patterns.md#recurring-managed-work",
        "focus": "GetComponent<Rigidbody>",
        "check": "对象可能更换组件时，在更换边界重新绑定。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/StepMotionController.cs",
        "line": 15,
        "code": "private void Awake()\n{\n    _body = GetComponent<Rigidbody>();\n    _pose = transform;\n    enabled = false;\n}"
      },
      {
        "id": "hash",
        "title": "缓存 Animator 状态哈希",
        "titleEn": "Cache Animator state hashes",
        "why": "StringToHash 仅在静态初始化时执行一次，播放时直接使用整数标识。",
        "whyEn": "StringToHash runs once in a static initializer. Playback passes the integer ID.",
        "guide": "allocation-and-ownership-patterns.md#recurring-managed-work",
        "focus": "StringToHash",
        "check": "控制器中状态路径或层名改变时，同步核对这两个常量。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/ChargePulseController.cs",
        "line": 10,
        "code": "public const string IdleState = \"Idle\";\npublic const string PulseState = \"Pulse\";\n\nprivate static readonly int _idleStateHash = Animator.StringToHash(\"Base Layer.\" + IdleState);\nprivate static readonly int _pulseStateHash = Animator.StringToHash(\"Base Layer.\" + PulseState);"
      },
      {
        "id": "wait",
        "title": "复用 YieldInstruction 实例",
        "titleEn": "Reuse YieldInstruction instances",
        "why": "WaitForFixedUpdate 不含状态，协程循环内复用同一实例，避免每次迭代分配。",
        "whyEn": "WaitForFixedUpdate holds no state, so the coroutine loop yields the same instance and allocates nothing per iteration.",
        "guide": "allocation-and-ownership-patterns.md#recurring-managed-work",
        "focus": "yield return _fixedStep",
        "check": "这条规则适用于固定步等待。随机时长、实时时钟及带状态的等待需要分别评估。",
        "code": "private readonly WaitForFixedUpdate _fixedStep = new WaitForFixedUpdate();\n\nprivate IEnumerator Follow()\n{\n    while (_following)\n    {\n        yield return _fixedStep;\n        if (_following) ApplyPose();\n    }\n}"
      },
      {
        "id": "find",
        "title": "缓存场景查找结果",
        "titleEn": "Cache scene lookup results",
        "why": "FindWithTag 需要检索场景对象，仅在 Start 执行一次，Update 直接使用已保存的引用。",
        "whyEn": "FindWithTag searches the scene, so it runs once in Start. Update uses the stored reference.",
        "guide": "allocation-and-ownership-patterns.md#recurring-managed-work",
        "focus": "FindWithTag",
        "check": "目标可能被销毁或替换时，由替换方通知并更新引用。",
        "code": "private void Start() => _player = GameObject.FindWithTag(\"Player\").transform;\n\nprivate void Update() => _marker.position = _player.position;"
      },
      {
        "id": "reflection",
        "title": "反射成员缓存为委托",
        "titleEn": "Cache reflected members as delegates",
        "why": "GetMethod 与委托创建仅在静态初始化时执行一次，后续调用不再经过反射。",
        "whyEn": "GetMethod and CreateDelegate run once in static initializers. Later calls go through the delegate, not through reflection.",
        "guide": "allocation-and-ownership-patterns.md#recurring-managed-work",
        "focus": "CreateDelegate",
        "check": "IL2CPP 构建需要保留目标方法，防止代码裁剪后查找失败。",
        "code": "private static readonly MethodInfo _method = typeof(Buff).GetMethod(nameof(Buff.Apply));\nprivate static readonly Action<Buff> _apply = (Action<Buff>)_method.CreateDelegate(typeof(Action<Buff>));\n\npublic void Apply(Buff buff) => _apply(buff);"
      },
      {
        "id": "renderer-material",
        "title": "缓存 Renderer.material 实例",
        "titleEn": "Cache the Renderer.material instance",
        "why": "首次访问 material 会为该 Renderer 创建独立实例。保存引用后复用，销毁时一并释放。",
        "whyEn": "The first access to material creates an instance for that Renderer. Store the reference, reuse it and destroy it with the component.",
        "guide": "allocation-and-ownership-patterns.md#resource-release-and-ordering",
        "focus": "_renderer.material",
        "check": "仅销毁自身创建的实例。共享材质与其他 Renderer 不受影响。",
        "code": "private void Awake() => _material = _renderer.material;\n\npublic void SetTint(Color tint) => _material.color = tint;\n\nprivate void OnDestroy() => Destroy(_material);"
      },
      {
        "id": "wait-seconds",
        "title": "缓存固定时长的 WaitForSeconds",
        "titleEn": "Cache fixed-interval WaitForSeconds",
        "why": "间隔固定时在 Awake 创建一次并重复使用，间隔变更时再重建。",
        "whyEn": "A fixed interval is created once in Awake and yielded repeatedly. Create a new instance only when the interval changes.",
        "guide": "allocation-and-ownership-patterns.md#recurring-managed-work",
        "focus": "yield return _delay",
        "check": "随机间隔不适用。需要忽略时间缩放时改用 WaitForSecondsRealtime。",
        "code": "private void Awake() => _delay = new WaitForSeconds(_interval);\n\nprivate IEnumerator Regenerate()\n{\n    while (_alive)\n    {\n        yield return _delay;\n        Heal();\n    }\n}"
      },
      {
        "id": "lazy",
        "title": "按需加载可选资源",
        "titleEn": "Load optional assets on demand",
        "why": "序列化字段仅保存 AssetReference，进入 Boss 房间时才加载预制体，启动时不占用对应内存。",
        "whyEn": "The serialized field holds only an AssetReference. The prefab loads when the player enters the boss room, so it uses no memory at startup.",
        "guide": "runtime-resources-and-gc.md#own-acquisition-and-release",
        "focus": "LoadAssetAsync",
        "check": "离开房间并销毁全部实例后再释放。加载未完成时离开也应正确释放。",
        "code": "[SerializeField] private AssetReferenceGameObject _boss;\nprivate AsyncOperationHandle<GameObject> _lease;\n\npublic void EnterBossRoom() => _lease = _boss.LoadAssetAsync();\n\npublic void LeaveBossRoom() => Addressables.Release(_lease);"
      },
      {
        "id": "share-load",
        "title": "合并相同资源的加载请求",
        "titleEn": "Share one load handle per asset",
        "why": "句柄有效时直接返回，相同资源仅发起一次加载。",
        "whyEn": "A valid handle is returned as is, so the same asset is loaded only once.",
        "guide": "runtime-resources-and-gc.md#own-acquisition-and-release",
        "focus": "_lease.IsValid()",
        "check": "全部使用者结束后只释放一次。加载失败时先清空句柄再重试。",
        "code": "public AsyncOperationHandle<GameObject> Load()\n{\n    if (!_lease.IsValid()) _lease = Addressables.LoadAssetAsync<GameObject>(_key);\n    return _lease;\n}"
      }
    ]
  },
  {
    "id": "memory",
    "rules": [
      {
        "id": "tag",
        "title": "使用 CompareTag 比较标签",
        "titleEn": "Compare tags with CompareTag",
        "why": "CompareTag 不返回托管字符串，避免访问 tag 属性产生的分配。",
        "whyEn": "CompareTag returns no managed string, which avoids the allocation made by reading the tag property.",
        "guide": "allocation-and-ownership-patterns.md#recurring-managed-work",
        "focus": "CompareTag",
        "check": "确认标签挂在碰撞体对应的对象上。子碰撞体和根节点可能不同。",
        "code": "private void OnTriggerEnter(Collider other)\n{\n    if (!other.CompareTag(\"Player\")) return;\n    Collect(other.gameObject);\n}"
      },
      {
        "id": "capacity",
        "title": "按上限预分配列表容量",
        "titleEn": "Preallocate list capacity",
        "why": "结果数量不超过输入长度，构造时指定容量，避免扩容引起的重复分配与复制。",
        "whyEn": "The result never exceeds the input length. Passing that capacity to the constructor avoids repeated reallocation and copying as the list grows.",
        "guide": "allocation-and-ownership-patterns.md#recurring-managed-work",
        "focus": "samples.Length",
        "check": "把首次扩容和稳定循环分开计数。峰值过去后也要观察保留容量。",
        "file": "examples/charge-pulse/Assets/Editor/Tests/CodeCases.cs",
        "line": 67,
        "code": "int[] samples = { -2, 1, 4, 0, 6 };\nList<int> owned = new List<int>(samples.Length);\nFilter(samples, 0, owned);"
      },
      {
        "id": "typed-scan",
        "title": "以显式循环替代带闭包的 LINQ",
        "titleEn": "Replace capturing LINQ with a loop",
        "why": "阈值作为参数传入，结果写入复用列表，避免闭包捕获与结果数组的分配。",
        "whyEn": "The threshold is passed as a parameter and the results go into a reused list, which avoids the closure and the result array.",
        "guide": "allocation-and-ownership-patterns.md#recurring-managed-work",
        "focus": "foreach (int sample",
        "check": "保持原始顺序。空输入、等于阈值和超过阈值都要对照。",
        "file": "examples/charge-pulse/Assets/Editor/Tests/CodeCases.cs",
        "line": 202,
        "code": "private static void Filter(int[] source, int threshold, List<int> result)\n{\n    result.Clear();\n    foreach (int sample in source) if (sample > threshold) result.Add(sample);\n}"
      },
      {
        "id": "snapshot",
        "title": "使用 ListPool 租借通知快照",
        "titleEn": "Rent the snapshot from ListPool",
        "why": "回调期间允许增删订阅。每次通知从 ListPool 租借独立快照，using 保证异常时同样归还。",
        "whyEn": "Listeners may subscribe or unsubscribe during a callback. Each notification rents its own snapshot from ListPool, and using returns it even when a listener throws.",
        "guide": "allocation-and-ownership-patterns.md#recurring-managed-work",
        "focus": "ListPool<Action>.Get",
        "check": "依赖 UnityEngine.Pool。监听者不能保留快照，在嵌套通知时检查两层数据互不覆盖。",
        "code": "using (ListPool<Action>.Get(out List<Action> snapshot))\n{\n    snapshot.AddRange(_listeners);\n    foreach (Action listener in snapshot) listener();\n}"
      },
      {
        "id": "controls",
        "title": "以对照组验证 GC 分配探针",
        "titleEn": "Validate the GC probe with controls",
        "why": "分别采样空操作与一次已知分配。前者为 0 且后者大于 0 时，零分配结论方可成立。",
        "whyEn": "Sample an empty interval and one known allocation. A zero-allocation result holds only when the first reads zero and the second reads above zero.",
        "guide": "runtime-resources-and-gc.md#measure-a-recurring-path",
        "focus": "new byte[64]",
        "check": "空探针为 0，刻意分配时大于 0。只解释所测线程和区间。",
        "file": "examples/charge-pulse/Assets/Editor/Tests/CodeCases.cs",
        "line": 74,
        "code": "recorder.Start();\nrecorder.Stop();\nint idle = recorder.Count;\nrecorder.Reset();\nrecorder.Start();\nGC.KeepAlive(new byte[64]);\nrecorder.Stop();\nint deliberate = recorder.Count;\nAssert.That(idle, Is.Zero, \"The idle probe must stay quiet.\");\nAssert.That(deliberate, Is.GreaterThan(0), \"A silent positive control invalidates a zero-allocation claim.\");"
      },
      {
        "id": "builder",
        "title": "循环内使用 StringBuilder 拼接",
        "titleEn": "Use StringBuilder in loops",
        "why": "复用同一 StringBuilder，最后只生成一次字符串，避免每次 += 产生中间字符串。",
        "whyEn": "One reused StringBuilder produces a single string at the end, with no intermediate string for each +=.",
        "guide": "allocation-and-ownership-patterns.md#recurring-managed-work",
        "focus": "_builder.Append",
        "check": "连续调用两次，第二次结果不得残留上一次的内容。",
        "code": "_builder.Clear();\nforeach (string name in _names) _builder.Append(name).Append('\\n');\n_label.text = _builder.ToString();"
      },
      {
        "id": "array-property",
        "title": "避免重复访问返回数组的属性",
        "titleEn": "Avoid properties that allocate arrays",
        "why": "Mesh.vertices 每次访问都返回新数组。GetVertices 写入复用列表，遍历期间不再分配。",
        "whyEn": "Mesh.vertices returns a new array on every access. GetVertices fills a reused list, so the loop allocates nothing.",
        "guide": "allocation-and-ownership-patterns.md#recurring-managed-work",
        "focus": "GetVertices",
        "check": "列表首次扩容仍会分配，预热后再测量。",
        "code": "_mesh.GetVertices(_vertices);\nforeach (Vector3 vertex in _vertices) _bounds.Encapsulate(vertex);"
      },
      {
        "id": "boxing",
        "title": "结构体字典键实现 IEquatable<T>",
        "titleEn": "Implement IEquatable<T> on struct keys",
        "why": "结构体作为字典键时提供强类型 Equals，键比较不再装箱。",
        "whyEn": "A struct used as a dictionary key provides a strongly typed Equals, so key comparisons no longer box.",
        "guide": "allocation-and-ownership-patterns.md#recurring-managed-work",
        "focus": "IEquatable<Cell>",
        "check": "相等的键必须返回相同的哈希值。",
        "code": "public readonly struct Cell : IEquatable<Cell>\n{\n    private readonly int _x, _y;\n    public Cell(int x, int y) { _x = x; _y = y; }\n    public bool Equals(Cell other) => _x == other._x && _y == other._y;\n    public override bool Equals(object other) => other is Cell cell && Equals(cell);\n    public override int GetHashCode() => HashCode.Combine(_x, _y);\n}"
      },
      {
        "id": "params",
        "title": "避免 params 数组分配",
        "titleEn": "Avoid params array allocations",
        "why": "Mathf.Max 传入三个参数时会创建数组，改为嵌套两参数重载。",
        "whyEn": "Mathf.Max with three arguments allocates a params array. Nest the two-argument overload instead.",
        "guide": "allocation-and-ownership-patterns.md#recurring-managed-work",
        "focus": "Mathf.Max(Mathf.Max",
        "check": "参数顺序不影响结果。先确认所用版本没有提供免分配的重载。",
        "code": "float peak = Mathf.Max(Mathf.Max(_fire, _ice), _wind);"
      }
    ]
  },
  {
    "id": "logs",
    "rules": [
      {
        "id": "log-loop",
        "title": "循环结束后汇总输出日志",
        "titleEn": "Log one summary after the loop",
        "why": "循环体内不输出日志，结束后只记录一次总数，避免逐项格式化与调用栈采集。",
        "whyEn": "The loop body writes no log. One entry with the total follows the loop, which avoids formatting a message and capturing a stack trace per item.",
        "guide": "unity-csharp-rules.md#logs-and-exceptions",
        "focus": "Debug.Log",
        "check": "逐项诊断仅在排查问题时临时开启。",
        "code": "foreach (Enemy enemy in _wave) enemy.Spawn();\nDebug.Log($\"[Spawner] Wave {_index} spawned {_wave.Length}\");"
      },
      {
        "id": "log-failure",
        "title": "仅记录关键失败",
        "titleEn": "Log only critical failures",
        "why": "正常流程与中间步骤不写日志，每个失败分支最多输出一条。",
        "whyEn": "The normal path and intermediate steps write no log. Each failure branch writes at most one entry.",
        "guide": "unity-csharp-rules.md#logs-and-exceptions",
        "focus": "Debug.LogWarning",
        "check": "同一失败不得在多层调用中重复记录。",
        "code": "if (!_catalog.TryGetValue(id, out Item item))\n{\n    Debug.LogWarning($\"[Shop] Missing item {id}\");\n    return;\n}\nShow(item);"
      },
      {
        "id": "try-loop",
        "title": "Update 内不使用 try/catch",
        "titleEn": "Keep try/catch out of Update",
        "why": "目标缺失属于正常分支，先用 TryGetValue 判断。抛出异常会分配异常对象并采集调用栈。",
        "whyEn": "A missing target is an expected case, so test for it with TryGetValue. Throwing allocates an exception object and captures a stack trace.",
        "guide": "unity-csharp-rules.md#logs-and-exceptions",
        "focus": "TryGetValue",
        "check": "移除目标后，标记停留在原位且不抛出异常。",
        "code": "private void Update()\n{\n    if (!_targets.TryGetValue(_targetId, out Transform target)) return;\n    _marker.position = target.position;\n}"
      },
      {
        "id": "try-parse",
        "title": "使用 TryParse 替代异常捕获",
        "titleEn": "Use TryParse instead of try/catch",
        "why": "输入不合法时返回 false 并采用默认值，不抛出异常。",
        "whyEn": "Invalid input returns false and the default value is used. No exception is thrown.",
        "guide": "unity-csharp-rules.md#logs-and-exceptions",
        "focus": "int.TryParse",
        "check": "分别验证空字符串、字母与超出范围的数字。",
        "code": "if (!int.TryParse(input, out int amount)) amount = 1;"
      }
    ]
  },
  {
    "id": "jobs",
    "rules": [
      {
        "id": "native",
        "title": "读取结果前先完成 Job",
        "titleEn": "Complete the job before reading results",
        "why": "NativeArray 在多次调度间复用。先调用 Complete，再读取或释放，避免主线程与工作线程的数据竞争。",
        "whyEn": "The NativeArray is reused across schedules. Call Complete before reading or disposing it, which rules out a data race between the main thread and worker threads.",
        "guide": "runtime-resources-and-gc.md#schedule-data-and-bound-reuse",
        "focus": "pending.Complete",
        "check": "这里用 using 管理数组。多个消费者存在时，释放必须晚于最后一个消费者。",
        "file": "examples/charge-pulse/Assets/Editor/Tests/CodeCases.cs",
        "line": 43,
        "code": "MotionSample[] input = { new MotionSample { Speed = 2f }, new MotionSample { Position = 10f, Speed = -3f } };\nusing NativeArray<MotionSample> samples = new NativeArray<MotionSample>(input, Allocator.Persistent);\nAdvanceJob job = new AdvanceJob { Samples = samples, Seconds = 0.5f };\n\nJobHandle pending = job.Schedule();\npending.Complete();\nAssert.That(samples[0].Position, Is.EqualTo(1f));\nAssert.That(samples[1].Position, Is.EqualTo(8.5f));"
      },
      {
        "id": "ecs",
        "title": "以 EntityArchetype 批量创建实体",
        "titleEn": "Batch-create entities from an archetype",
        "why": "实体数量与组件布局已知时，单次 CreateEntity 完成批量创建，再逐项写入初始值。",
        "whyEn": "When the entity count and the component layout are known, one CreateEntity call creates the whole batch. Initial values are then written per entity.",
        "guide": "entity-creation.md#create-a-batch-in-code",
        "focus": "manager.CreateEntity",
        "check": "示例释放临时实体编号数组。实体本身仍归当前 World 管理，少量生成要单独比较成本。",
        "file": "unity-code-skill/references/entity-creation.md",
        "line": 36,
        "code": "public static void Spawn(EntityManager manager, EntityArchetype archetype, int count, float2 origin, float speed)\n{\n    using NativeArray<Entity> bullets = manager.CreateEntity(archetype, count, Allocator.Temp);\n    for (int i = 0; i < bullets.Length; i++)\n    {\n        math.sincos(math.PI2 * i / count, out float sin, out float cos);\n        manager.SetComponentData(bullets[i], LocalTransform.FromPosition(new float3(origin, 0)));\n        manager.SetComponentData(bullets[i], new Velocity { Value = new float2(cos, sin) * speed });\n    }\n}"
      },
      {
        "id": "burst",
        "title": "纯数据计算使用 Burst 编译",
        "titleEn": "Compile data-only work with Burst",
        "why": "逐元素计算不访问 Unity 对象，由 Burst 编译为原生代码并在工作线程并行执行。",
        "whyEn": "The per-element calculation touches no Unity object, so Burst compiles it to native code and worker threads run it in parallel.",
        "guide": "many-object-physics.md#jobs-and-burst",
        "focus": "[BurstCompile]",
        "check": "在 Release Player 中测量。编辑器的安全检查会影响耗时。",
        "code": "[BurstCompile]\npublic struct DistanceJob : IJobParallelFor\n{\n    [ReadOnly] public NativeArray<float3> Positions;\n    [WriteOnly] public NativeArray<float> Distances;\n    public float3 Target;\n\n    public void Execute(int index) => Distances[index] = math.distance(Positions[index], Target);\n}"
      },
      {
        "id": "query",
        "title": "缓存 EntityQuery",
        "titleEn": "Cache the EntityQuery",
        "why": "OnCreate 创建一次查询，OnUpdate 直接复用，不在每帧重新创建。",
        "whyEn": "The query is created once in OnCreate and reused in OnUpdate, not rebuilt every frame.",
        "guide": "allocation-and-ownership-patterns.md#recurring-managed-work",
        "focus": "GetEntityQuery",
        "check": "查询随所属 World 一同失效，不得跨 World 使用。",
        "code": "private EntityQuery _enemies;\n\npublic void OnCreate(ref SystemState state) => _enemies = state.GetEntityQuery(ComponentType.ReadOnly<Enemy>());\n\npublic void OnUpdate(ref SystemState state)\n{\n    if (!_enemies.IsEmpty) Advance(ref state);\n}"
      }
    ]
  },
  {
    "id": "pool",
    "rules": [
      {
        "id": "material",
        "title": "归还材质时还原属性",
        "titleEn": "Restore material properties on release",
        "why": "对象池仅复用自身创建的材质实例。归还时还原颜色，销毁仅作用于池内实例。",
        "whyEn": "The pool reuses only the material instances it created. Release restores the color, and destruction applies only to pooled instances.",
        "guide": "allocation-and-ownership-patterns.md#resource-release-and-ordering",
        "focus": "void Restore",
        "check": "DestroyImmediate 仅用于这里的编辑器测试。运行时对象用对应的生命周期释放。",
        "file": "examples/charge-pulse/Assets/Editor/Tests/CodeCases.cs",
        "line": 127,
        "code": "Material Create() => new Material(shared);\nvoid Restore(Material material) => material.SetColor(tint, shared.GetColor(tint));\nusing ObjectPool<Material> pool = new ObjectPool<Material>(Create, null, Restore, Object.DestroyImmediate, defaultCapacity: 1, maxSize: 1);\n\nactive = pool.CountActive < 1 ? pool.Get() : null;\nactive.SetColor(tint, Color.red);\nMaterial denied = pool.CountActive < 1 ? pool.Get() : null;\nAssert.That(denied, Is.Null, \"maxSize alone only bounds retained entries.\");\nAssert.That(shared.GetColor(tint), Is.EqualTo(Color.white));\npool.Release(active);\n\nMaterial reused = pool.Get();\nAssert.That(reused, Is.SameAs(active));\nAssert.That(reused.GetColor(tint), Is.EqualTo(Color.white));\npool.Release(reused);"
      }
    ]
  }
];
