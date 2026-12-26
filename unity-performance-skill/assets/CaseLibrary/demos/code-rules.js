// Teaching examples link to the rule. Verbatim excerpts also carry their file and first line.
const codeRules = [
  {
    "id": "style",
    "title": "C# 写法",
    "rules": [
      {
        "id": "statement",
        "title": "一句能写清的调用放一行",
        "why": "参数短、用途明确时，让读者一眼看到调用对象、方法和参数。",
        "guide": "unity-csharp-rules.md#c-style",
        "focus": "_animator.Play",
        "check": "表达式太长或工具有明确要求时，再按逻辑分行。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/ChargePulseController.cs",
        "line": 36,
        "code": "public void StartPulse()\n{\n    if (!isActiveAndEnabled || Stage != PulseStage.Recycled) return;\n    _animator.Play(_pulseStateHash, 0, 0f);\n    SetStage(PulseStage.Prepare);\n}"
      },
      {
        "id": "simple-property",
        "title": "简单属性写成一行",
        "why": "阶段对外可读，只有控制器能改。把 get 和 private set 放在同一行就能看清权限。",
        "guide": "unity-csharp-rules.md#c-style",
        "focus": "private set",
        "check": "外部代码只能读取 Stage，不能绕过阶段切换逻辑。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/ChargePulseController.cs",
        "line": 16,
        "code": "[SerializeField] private Animator _animator;\n[SerializeField] private GameObject _visuals;\n[SerializeField] private ParticleSystem _sparks;\n\npublic PulseStage Stage { get; private set; }\npublic event Action<PulseStage> StageChanged;"
      },
      {
        "id": "checked-property",
        "title": "有校验的属性展开写",
        "why": "输入需要限制范围时，把校验和赋值放在 setter 里，所有调用方共用同一条规则。",
        "guide": "unity-csharp-rules.md#c-style",
        "focus": "value < 0",
        "check": "负数会被拒绝。校验失败时，原来的生命值保持不变。",
        "code": "private int _health;\npublic int Health\n{\n    get => _health;\n    set\n    {\n        if (value < 0) throw new ArgumentOutOfRangeException(nameof(value));\n        _health = value;\n    }\n}"
      },
      {
        "id": "guard",
        "title": "单句 if 直接返回",
        "why": "当前阶段不允许发射时，尽早退出，让后续动作留在正常缩进层级。",
        "guide": "unity-csharp-rules.md#c-style",
        "focus": "if (!isActive",
        "check": "停用或正在蓄力时再次点击，不能重播动画。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/ChargePulseController.cs",
        "line": 36,
        "code": "public void StartPulse()\n{\n    if (!isActiveAndEnabled || Stage != PulseStage.Recycled) return;\n    _animator.Play(_pulseStateHash, 0, 0f);\n    SetStage(PulseStage.Prepare);\n}"
      },
      {
        "id": "braces",
        "title": "多条语句用花括号",
        "why": "发现重复单例时，销毁和退出必须一起执行。括号明确了条件覆盖的范围。",
        "guide": "unity-csharp-rules.md#c-style",
        "focus": "Destroy(gameObject)",
        "check": "首次创建时仍能执行 Instance 赋值。",
        "file": "unity-code-skill/assets/Singleton.cs",
        "line": 11,
        "code": "public virtual void Awake()\n{\n    if (Instance != null && Instance != this)\n    {\n        Destroy(gameObject);\n        return;\n    }\n    Instance = (T)this;\n}"
      },
      {
        "id": "two-ways",
        "title": "两个结果用 if / else",
        "why": "互斥的两种结果直接分支，更容易看出另一路何时执行。",
        "guide": "unity-csharp-rules.md#c-style",
        "focus": "else",
        "check": "解除暂停后从暂停处继续。",
        "code": "if (isPaused) music.Pause();\nelse music.UnPause();"
      },
      {
        "id": "switch",
        "title": "多个阶段用 switch 表达",
        "why": "每个阶段只允许进入指定的下一阶段。把映射集中起来，最后处理剩余情况。",
        "guide": "unity-csharp-rules.md#c-style",
        "focus": "Stage switch",
        "check": "最后的 _ 是匹配分支的通配符。检查每个可达阶段都有预期结果。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/ChargePulseController.cs",
        "line": 47,
        "code": "PulseStage nextStage = Stage switch\n{\n    PulseStage.Prepare => PulseStage.Preparing,\n    PulseStage.Preparing => PulseStage.Prepared,\n    PulseStage.Prepared => PulseStage.Releasing,\n    PulseStage.Releasing => PulseStage.Released,\n    PulseStage.Released => PulseStage.Retracting,\n    _ => PulseStage.Recycled\n};"
      },
      {
        "id": "type",
        "title": "能写明类型就写明",
        "why": "声明就能看出查到的是 UI Toolkit 根节点。匿名类型或显式类型过于冗长时再考虑 var。",
        "guide": "unity-csharp-rules.md#c-style",
        "focus": "VisualElement root",
        "check": "读者无需打开属性定义，就能判断 root 可调用哪些方法。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/ChargePulseHudController.cs",
        "line": 15,
        "code": "private void OnEnable()\n{\n    VisualElement root = _document.rootVisualElement;\n    _chargeButton = root.Q<Button>(\"charge\");\n    _status = root.Q<Label>(\"status\");\n    _chargeButton.clicked += _pulse.StartPulse;\n    _pulse.StageChanged += ShowStage;\n    ShowStage(_pulse.Stage);\n}"
      },
      {
        "id": "private-fields",
        "title": "私有字段用完整单词",
        "why": "组件引用保留 private，私有字段用下划线开头。通过序列化提供编辑入口。",
        "guide": "unity-csharp-rules.md#c-style",
        "focus": "private Animator",
        "check": "仅用于 Inspector 绑定的字段，无需开放公共写入或 internal 权限。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/ChargePulseController.cs",
        "line": 16,
        "code": "[SerializeField] private Animator _animator;\n[SerializeField] private GameObject _visuals;\n[SerializeField] private ParticleSystem _sparks;\n\npublic PulseStage Stage { get; private set; }\npublic event Action<PulseStage> StageChanged;\n\nprivate void OnEnable()\n{\n    _visuals.SetActive(true);\n    _animator.Play(_idleStateHash, 0, 0f);\n}"
      },
      {
        "id": "inline",
        "title": "简单的一次性表达式就地使用",
        "why": "这个按钮只关心当前能否蓄力。把布尔条件直接传给 SetEnabled 即可。",
        "guide": "unity-csharp-rules.md#c-style",
        "focus": "SetEnabled",
        "check": "当判断需要多处复用或独立验证时，再提取为有明确职责的方法。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/ChargePulseHudController.cs",
        "line": 31,
        "code": "private void ShowStage(PulseStage stage)\n{\n    switch (stage)\n    {\n        case PulseStage.Recycled:\n            _status.text = \"Ready\";\n            break;\n        case PulseStage.Releasing:\n        case PulseStage.Released:\n            _status.text = \"Releasing\";\n            break;\n        case PulseStage.Retracting:\n            _status.text = \"Recovering\";\n            break;\n        default:\n            _status.text = \"Charging\";\n            break;\n    }\n\n    _chargeButton.SetEnabled(stage == PulseStage.Recycled);\n}"
      },
      {
        "id": "direct",
        "title": "直接调用实际处理者",
        "why": "按钮可以直接订阅控制器的 StartPulse。单纯转发参数的中间方法会增加查找成本。",
        "guide": "unity-csharp-rules.md#c-style",
        "focus": "_pulse.StartPulse",
        "check": "需要校验、转换、兼容旧接口时，保留提供这些行为的独立方法。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/ChargePulseHudController.cs",
        "line": 15,
        "code": "private void OnEnable()\n{\n    VisualElement root = _document.rootVisualElement;\n    _chargeButton = root.Q<Button>(\"charge\");\n    _status = root.Q<Label>(\"status\");\n    _chargeButton.clicked += _pulse.StartPulse;\n    _pulse.StageChanged += ShowStage;\n    ShowStage(_pulse.Stage);\n}\n\nprivate void OnDisable()\n{\n    _chargeButton.clicked -= _pulse.StartPulse;\n    _pulse.StageChanged -= ShowStage;\n}"
      },
      {
        "id": "own-results",
        "title": "异步结果要有接收者",
        "why": "命名并等待操作，让调用方看得到结果和异常。返回多个值时，同样保留有业务意义的名字。",
        "guide": "unity-csharp-rules.md#c-style",
        "focus": "await LoadProfileAsync",
        "check": "避免用 _ = 吞掉任务或用元组丢弃值。回到界面前还要核对请求是否仍然有效。",
        "code": "async Task RefreshProfileAsync()\n{\n    (Profile profile, int revision) = await LoadProfileAsync();\n    ShowProfile(profile, revision);\n}"
      },
      {
        "id": "initialized",
        "title": "初始化后直接使用已绑定的值",
        "why": "组件在 Awake 缓存自己的引用，进入固定步更新时直接消费这份绑定。",
        "guide": "unity-csharp-rules.md#c-style",
        "focus": "_body.MovePosition",
        "check": "前提是组件依赖已保证，且存活期一致。可能被替换的外部对象仍需检查。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/StepMotionController.cs",
        "line": 15,
        "code": "private void Awake()\n{\n    _body = GetComponent<Rigidbody>();\n    _pose = transform;\n    enabled = false;\n}\n\nprivate void FixedUpdate()\n{\n    _body.MovePosition(_body.position + _velocity * Time.fixedDeltaTime);\n}"
      },
      {
        "id": "json",
        "title": "让序列化器处理引号和换行",
        "why": "将含引号和换行的值放进对象，再序列化为 JSON。手工拼接会把转义细节散落在业务代码里。",
        "guide": "unity-csharp-rules.md#prompt-strings-and-editor-controls",
        "focus": "JsonUtility.ToJson",
        "check": "解析后逐字比较，确认引号和真实换行都保留。",
        "file": "examples/charge-pulse/Assets/Editor/Tests/CodeCases.cs",
        "line": 195,
        "code": "const string answer = \"Ring \\\"A\\\"\\nblue\";\nPromptValue value = new PromptValue { answer = answer };\nstring promptBody = JsonUtility.ToJson(value);\nPromptValue decoded = JsonUtility.FromJson<PromptValue>(promptBody);\nAssert.That(decoded.answer, Is.EqualTo(answer));"
      },
      {
        "id": "editor-row",
        "title": "同一行控件使用相同高度",
        "why": "Editor 下拉框与刷新按钮共用同一行高度。样式显式传入，避免两个控件按不同默认尺寸排版。",
        "guide": "unity-csharp-rules.md#prompt-strings-and-editor-controls",
        "focus": "GUILayout.Height(height)",
        "check": "只在 Editor 程序集中使用。缩窄面板时检查两端仍能操作。",
        "code": "float height = EditorGUIUtility.singleLineHeight;\nusing (new EditorGUILayout.HorizontalScope())\n{\n    _index = EditorGUILayout.Popup(_index, _options, EditorStyles.popup, GUILayout.Height(height));\n    if (GUILayout.Button(\"Refresh\", EditorStyles.miniButton, GUILayout.Height(height))) RefreshOptions();\n}"
      }
    ]
  },
  {
    "id": "structure",
    "title": "职责与结构",
    "rules": [
      {
        "id": "one-writer",
        "title": "一个状态只交给一个写入者",
        "why": "控制器先检查值有没有改变。写入新阶段后，再通知所有表现层。",
        "guide": "unity-game-code-structure-design.md#ownership",
        "focus": "Stage = stage",
        "check": "重复写同一个阶段不发通知，接收者读到的已经是新值。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/ChargePulseController.cs",
        "line": 72,
        "code": "private void SetStage(PulseStage stage)\n{\n    if (Stage == stage) return;\n    Stage = stage;\n    StageChanged?.Invoke(stage);\n}"
      },
      {
        "id": "controller",
        "title": "局部表现留给 Controller",
        "why": "动画进入释放阶段时播放粒子，回收阶段清理粒子并恢复待机。规则和表现由同一对象维护。",
        "guide": "unity-game-code-structure-design.md#ownership",
        "focus": "_sparks.Stop",
        "check": "回收再启用，不应残留上一轮的粒子。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/ChargePulseController.cs",
        "line": 58,
        "code": "switch (nextStage)\n{\n    case PulseStage.Releasing:\n        _sparks.Play(false);\n        break;\n    case PulseStage.Recycled:\n        _sparks.Stop(false, ParticleSystemStopBehavior.StopEmittingAndClear);\n        _animator.Play(_idleStateHash, 0, 0f);\n        break;\n}"
      },
      {
        "id": "manager",
        "title": "Manager 协调共享生命周期",
        "why": "多个界面依赖同一份声音设置时，由共享组件创建并提供一个实例。",
        "guide": "unity-game-code-structure-design.md#singleton-managers",
        "focus": "CreateInstance",
        "check": "先调用基类，再检查是否为保留实例。两个 Manager 不能各建一份设置。",
        "file": "unity-code-skill/references/unity-game-code-structure-design.md",
        "line": 35,
        "code": "public override void Awake()\n{\n    base.Awake();\n    if (Instance != this) return;\n    _settings = ScriptableObject.CreateInstance<SOAudioPreferences>();\n}"
      },
      {
        "id": "release-owner",
        "title": "单例只能清理自己的引用",
        "why": "重复实例的销毁回调也可能执行。先比较身份，确保它不能清空仍在工作的实例。",
        "guide": "unity-game-code-structure-design.md#singleton-managers",
        "focus": "Instance == this",
        "check": "先销毁重复对象，再销毁原对象。只有第二次才应清空 Instance。",
        "file": "unity-code-skill/assets/Singleton.cs",
        "line": 21,
        "code": "public virtual void OnDestroy()\n{\n    if (Instance == this) Instance = null;\n}"
      },
      {
        "id": "observer",
        "title": "同一事件通知多个独立读者",
        "why": "HUD 和音效分别响应一次状态变化，发布者无需知道具体表现组件。",
        "guide": "unity-game-code-structure-design.md#patterns",
        "focus": "+= PlayCue",
        "check": "只有一个直接调用者时可以直接调用。重复开关界面后，每个读者仍只收到一次。",
        "code": "private void OnEnable()\n{\n    _pulse.StageChanged += ShowStage;\n    _pulse.StageChanged += PlayCue;\n}\n\nprivate void OnDisable()\n{\n    _pulse.StageChanged -= ShowStage;\n    _pulse.StageChanged -= PlayCue;\n}"
      },
      {
        "id": "factory",
        "title": "多种对象共享创建策略时再加工厂",
        "why": "让同一个入口选择预制体并绑定归属。调用者只传递需要的类型和发射者。",
        "guide": "unity-game-code-structure-design.md#patterns",
        "focus": "shot.Bind(owner)",
        "check": "示例只有冰、火两种弹丸。预制体若在启用时读取 owner，应在激活前完成绑定。",
        "code": "Projectile Spawn(ShotType type, Actor owner)\n{\n    Projectile prefab = type == ShotType.Ice ? _ice : _fire;\n    Projectile shot = Instantiate(prefab);\n    shot.Bind(owner);\n    return shot;\n}"
      },
      {
        "id": "command",
        "title": "确实需要回放时才记录命令",
        "why": "把操作和执行时刻一起入队，让消费端按固定步序号重放。",
        "guide": "unity-game-code-structure-design.md#patterns",
        "focus": "_commands.Peek().Tick",
        "check": "这个队列要求输入已按时刻排序。只执行到期命令，并保留同一时刻的输入顺序。",
        "code": "_commands.Enqueue(new MoveCommand(tick, direction));\nwhile (_commands.Count > 0 && _commands.Peek().Tick <= currentTick)\n{\n    MoveCommand command = _commands.Dequeue();\n    Move(command.Direction);\n}"
      },
      {
        "id": "state",
        "title": "状态有进入和退出行为时再拆开",
        "why": "当一个阶段开始拥有独立的进入和清理动作，用显式切换管理它们。",
        "guide": "unity-game-code-structure-design.md#patterns",
        "focus": "_current?.Exit()",
        "check": "前提是 next 非空且回调不会重入。简单阶段映射仍可用 enum 和 switch。",
        "code": "void ChangeState(IActorState next)\n{\n    if (ReferenceEquals(_current, next)) return;\n    _current?.Exit();\n    _current = next;\n    _current.Enter();\n}"
      },
      {
        "id": "prototype",
        "title": "可变集合要按复制语义拆开",
        "why": "配置副本允许独立改动时，复制每个对象自己持有的可变集合。",
        "guide": "unity-game-code-structure-design.md#patterns",
        "focus": "new List<int>",
        "check": "改动副本中的槽位后，原对象不变。若元素是可变引用类型，另行确认是否需要逐项复制。",
        "code": "SpellLoadout Copy()\n{\n    return new SpellLoadout { Slots = new List<int>(Slots) };\n}"
      },
      {
        "id": "ecs",
        "title": "成批创建同一结构的实体",
        "why": "已知实体数量和组件布局时，使用同一个 EntityArchetype 批量创建，再逐项设置初值。",
        "guide": "entity-creation.md#create-a-batch-in-code",
        "focus": "manager.CreateEntity",
        "check": "示例释放临时实体编号数组。实体本身仍归当前 World 管理，少量生成要单独比较成本。",
        "file": "unity-code-skill/references/entity-creation.md",
        "line": 36,
        "code": "public static void Spawn(EntityManager manager, EntityArchetype archetype, int count, float2 origin, float speed)\n{\n    using NativeArray<Entity> bullets = manager.CreateEntity(archetype, count, Allocator.Temp);\n    for (int i = 0; i < bullets.Length; i++)\n    {\n        math.sincos(math.PI2 * i / count, out float sin, out float cos);\n        manager.SetComponentData(bullets[i], LocalTransform.FromPosition(new float3(origin, 0)));\n        manager.SetComponentData(bullets[i], new Velocity { Value = new float2(cos, sin) * speed });\n    }\n}"
      }
    ]
  },
  {
    "id": "lifecycle",
    "title": "生命周期",
    "rules": [
      {
        "id": "awake",
        "title": "Awake 先准备自身依赖",
        "why": "启动时缓存变化对象的 Transform。没有进行中的动画，就先关闭逐帧回调。",
        "guide": "unity-lifecycle-and-serialization.md#callback-ownership",
        "focus": "_visual = transform",
        "check": "初始状态没有动画请求，保持 Update 停止。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/TimedRevealController.cs",
        "line": 14,
        "code": "private void Awake()\n{\n    _visual = transform;\n    enabled = false;\n}"
      },
      {
        "id": "start",
        "title": "Start 读取其他对象已初始化的值",
        "why": "当依赖项由同一场景中已激活对象的 Awake 准备时，等到 Start 再读取。",
        "guide": "unity-lifecycle-and-serialization.md#callback-ownership",
        "focus": "ShowHealth",
        "check": "动态加载或延迟激活的对象要显式绑定，不能猜测两个 Start 的先后。",
        "code": "private void Start()\n{\n    ShowHealth(_player.Health);\n}"
      },
      {
        "id": "subscription",
        "title": "订阅和退订放在成对回调里",
        "why": "启用时连接输入和状态变化，停用时从原发布者解除相同的方法。",
        "guide": "unity-lifecycle-and-serialization.md#callback-ownership",
        "focus": "_pulse.StageChanged -=",
        "check": "连续启停三次，再点击一次，业务处理和界面响应都应只发生一次。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/ChargePulseHudController.cs",
        "line": 15,
        "code": "private void OnEnable()\n{\n    VisualElement root = _document.rootVisualElement;\n    _chargeButton = root.Q<Button>(\"charge\");\n    _status = root.Q<Label>(\"status\");\n    _chargeButton.clicked += _pulse.StartPulse;\n    _pulse.StageChanged += ShowStage;\n    ShowStage(_pulse.Stage);\n}\n\nprivate void OnDisable()\n{\n    _chargeButton.clicked -= _pulse.StartPulse;\n    _pulse.StageChanged -= ShowStage;\n}"
      },
      {
        "id": "admission",
        "title": "相同目标不启动新动画",
        "why": "先判断时长和目标。已经到达目标时直接结束，必要时只校正一次最终值。",
        "guide": "unity-lifecycle-and-serialization.md#frame-callbacks",
        "focus": "Mathf.Approximately",
        "check": "零时长、重复请求都应落在正确终点，并保持回调停用。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/TimedRevealController.cs",
        "line": 29,
        "code": "Vector3 current = _visual.localScale;\nif (duration <= 0f || Mathf.Approximately(current.x, target))\n{\n    Vector3 endpoint = Vector3.one * target;\n    if (!current.Equals(endpoint)) _visual.localScale = endpoint;\n    enabled = false;\n    return;\n}"
      },
      {
        "id": "update",
        "title": "Update 完成后停止逐帧执行",
        "why": "用经过时间计算进度，进度到达 1 后关闭这个组件的更新。",
        "guide": "unity-lifecycle-and-serialization.md#frame-callbacks",
        "focus": "enabled = false",
        "check": "这里使用不受 timeScale 影响的时间。暂停时是否继续动画由游戏需求决定。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/TimedRevealController.cs",
        "line": 20,
        "code": "private void Update()\n{\n    _progress = Mathf.Clamp01((Time.unscaledTime - _startedAt) / _duration);\n    _visual.localScale = Vector3.one * Mathf.SmoothStep(_from, _target, _progress);\n    if (_progress >= 1f) enabled = false;\n}"
      },
      {
        "id": "fixed",
        "title": "固定步推进物理对象",
        "why": "速度乘固定步长后得到本次位移。把刚体移动交给固定步回调。",
        "guide": "unity-lifecycle-and-serialization.md#frame-callbacks",
        "focus": "Time.fixedDeltaTime",
        "check": "示例跟随物理时钟。输入采样与物理推进可以使用不同的节奏。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/StepMotionController.cs",
        "line": 22,
        "code": "private void FixedUpdate()\n{\n    _body.MovePosition(_body.position + _velocity * Time.fixedDeltaTime);\n}"
      },
      {
        "id": "late",
        "title": "LateUpdate 跟随本帧姿态",
        "why": "在前面的移动完成后再读取姿态，只有发生变化时才写入标记位置和朝向。",
        "guide": "unity-lifecycle-and-serialization.md#frame-callbacks",
        "focus": "SetPositionAndRotation",
        "check": "停止移动后不再写相同姿态。若依赖另一个 LateUpdate，仍要明确执行顺序。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/StepMotionController.cs",
        "line": 27,
        "code": "private void LateUpdate()\n{\n    if (_marker.position != _pose.position || _marker.rotation != _pose.rotation)\n        _marker.SetPositionAndRotation(_pose.position, _pose.rotation);\n}"
      },
      {
        "id": "deadline",
        "title": "取消时停掉原定时项",
        "why": "保留 UI Toolkit 调度项的引用。界面提前关闭时，暂停同一个待执行项。",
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
    "id": "memory",
    "title": "内存与 GC",
    "rules": [
      {
        "id": "capacity",
        "title": "容量按业务上限预留",
        "why": "每个输入最多贡献一个结果，用输入长度预留列表容量。热路径开始前先跑一次。",
        "guide": "allocation-and-ownership-patterns.md#recurring-managed-work",
        "focus": "samples.Length",
        "check": "把首次扩容和稳定循环分开计数。峰值过去后也要观察保留容量。",
        "file": "examples/charge-pulse/Assets/Editor/Tests/CodeCases.cs",
        "line": 67,
        "code": "int[] samples = { -2, 1, 4, 0, 6 };\nList<int> owned = new List<int>(samples.Length);\nFilter(samples, 0, owned);"
      },
      {
        "id": "typed-scan",
        "title": "用带类型的循环代替捕获式筛选",
        "why": "直接把阈值传给方法，逐项检查并填入可复用列表。避免这条路径反复捕获阈值并构造结果数组。",
        "guide": "allocation-and-ownership-patterns.md#recurring-managed-work",
        "focus": "foreach (int sample",
        "check": "保持原始顺序。空输入、等于阈值和超过阈值都要对照。",
        "file": "examples/charge-pulse/Assets/Editor/Tests/CodeCases.cs",
        "line": 202,
        "code": "private static void Filter(int[] source, int threshold, List<int> result)\n{\n    result.Clear();\n    foreach (int sample in source)\n        if (sample > threshold) result.Add(sample);\n}"
      },
      {
        "id": "snapshot",
        "title": "允许重入时独占一份快照",
        "why": "监听者可能在回调中增删订阅。每次通知单独租借列表，回调结束或异常退出都归还。",
        "guide": "allocation-and-ownership-patterns.md#recurring-managed-work",
        "focus": "ListPool<Action>.Get",
        "check": "依赖 UnityEngine.Pool。监听者不能保留快照，在嵌套通知时检查两层数据互不覆盖。",
        "code": "using (ListPool<Action>.Get(out List<Action> snapshot))\n{\n    snapshot.AddRange(_listeners);\n    foreach (Action listener in snapshot) listener();\n}"
      },
      {
        "id": "hash",
        "title": "稳定的动画参数只计算一次",
        "why": "把固定的 Animator 状态路径转换为整数，播放时直接复用。",
        "guide": "allocation-and-ownership-patterns.md#recurring-managed-work",
        "focus": "StringToHash",
        "check": "控制器中状态路径或层名改变时，同步核对这两个常量。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/ChargePulseController.cs",
        "line": 10,
        "code": "public const string IdleState = \"Idle\";\npublic const string PulseState = \"Pulse\";\n\nprivate static readonly int _idleStateHash = Animator.StringToHash(\"Base Layer.\" + IdleState);\nprivate static readonly int _pulseStateHash = Animator.StringToHash(\"Base Layer.\" + PulseState);"
      },
      {
        "id": "component",
        "title": "缓存稳定的组件查询",
        "why": "同一对象上的组件在初始化时解析一次。每个物理步直接使用保存的引用。",
        "guide": "allocation-and-ownership-patterns.md#recurring-managed-work",
        "focus": "GetComponent<Rigidbody>",
        "check": "对象可能更换组件时，在更换边界重新绑定。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/StepMotionController.cs",
        "line": 15,
        "code": "private void Awake()\n{\n    _body = GetComponent<Rigidbody>();\n    _pose = transform;\n    enabled = false;\n}"
      },
      {
        "id": "tag",
        "title": "比较标签时直接调用 CompareTag",
        "why": "判断对象是否属于一个已注册标签时，在原目标上做类型明确的检查。",
        "guide": "allocation-and-ownership-patterns.md#recurring-managed-work",
        "focus": "CompareTag",
        "check": "确认标签挂在碰撞体对应的对象上。子碰撞体和根节点可能不同。",
        "code": "private void OnTriggerEnter(Collider other)\n{\n    if (!other.CompareTag(\"Player\")) return;\n    Collect(other.gameObject);\n}"
      },
      {
        "id": "wait",
        "title": "固定等待条件可复用",
        "why": "同一条协程反复等待固定物理步，可以持有一个无状态的等待对象。",
        "guide": "allocation-and-ownership-patterns.md#recurring-managed-work",
        "focus": "yield return _fixedStep",
        "check": "这条规则适用于固定步等待。随机时长、实时时钟及带状态的等待需要分别评估。",
        "code": "private readonly WaitForFixedUpdate _fixedStep = new WaitForFixedUpdate();\n\nprivate IEnumerator Follow()\n{\n    while (_following)\n    {\n        yield return _fixedStep;\n        if (_following) ApplyPose();\n    }\n}"
      },
      {
        "id": "controls",
        "title": "先证明分配探针能工作",
        "why": "用同一个记录器测空操作，再故意分配一个数组。两次结果能区分，零分配结论才有依据。",
        "guide": "runtime-resources-and-gc.md#measure-a-recurring-path",
        "focus": "new byte[64]",
        "check": "空探针为 0，刻意分配时大于 0。只解释所测线程和区间。",
        "file": "examples/charge-pulse/Assets/Editor/Tests/CodeCases.cs",
        "line": 74,
        "code": "recorder.Start();\nrecorder.Stop();\nint idle = recorder.Count;\nrecorder.Reset();\nrecorder.Start();\nGC.KeepAlive(new byte[64]);\nrecorder.Stop();\nint deliberate = recorder.Count;\nAssert.That(idle, Is.Zero, \"The idle probe must stay quiet.\");\nAssert.That(deliberate, Is.GreaterThan(0), \"A silent positive control invalidates a zero-allocation claim.\");"
      },
      {
        "id": "native",
        "title": "读取 Job 数据前完成依赖",
        "why": "同一批原生存储可复用。先完成任务，再读结果或释放容器，避免主线程和工作线程同时写入。",
        "guide": "runtime-resources-and-gc.md#schedule-data-and-bound-reuse",
        "focus": "pending.Complete",
        "check": "这里用 using 管理数组。多个消费者存在时，释放必须晚于最后一个消费者。",
        "file": "examples/charge-pulse/Assets/Editor/Tests/CodeCases.cs",
        "line": 43,
        "code": "MotionSample[] input = { new MotionSample { Speed = 2f }, new MotionSample { Position = 10f, Speed = -3f } };\nusing NativeArray<MotionSample> samples = new NativeArray<MotionSample>(input, Allocator.Persistent);\nAdvanceJob job = new AdvanceJob { Samples = samples, Seconds = 0.5f };\n\nJobHandle pending = job.Schedule();\npending.Complete();\nAssert.That(samples[0].Position, Is.EqualTo(1f));\nAssert.That(samples[1].Position, Is.EqualTo(8.5f));"
      },
      {
        "id": "material",
        "title": "归还材质时恢复原值",
        "why": "这个 Editor 测试只复用自己创建的材质实例。归还时恢复颜色，销毁时只处理池中的实例。",
        "guide": "allocation-and-ownership-patterns.md#resource-release-and-ordering",
        "focus": "actionOnRelease",
        "check": "DestroyImmediate 仅用于这里的编辑器测试。运行时对象用对应的生命周期释放。",
        "file": "examples/charge-pulse/Assets/Editor/Tests/CodeCases.cs",
        "line": 127,
        "code": "using ObjectPool<Material> pool = new ObjectPool<Material>(() => new Material(shared),\n    actionOnRelease: material => material.SetColor(tint, shared.GetColor(tint)),\n    actionOnDestroy: Object.DestroyImmediate, defaultCapacity: 1, maxSize: 1);\n\nactive = pool.CountActive < 1 ? pool.Get() : null;\nactive.SetColor(tint, Color.red);\nMaterial denied = pool.CountActive < 1 ? pool.Get() : null;\nAssert.That(denied, Is.Null, \"maxSize alone only bounds retained entries.\");\nAssert.That(shared.GetColor(tint), Is.EqualTo(Color.white));\npool.Release(active);\n\nMaterial reused = pool.Get();\nAssert.That(reused, Is.SameAs(active));\nAssert.That(reused.GetColor(tint), Is.EqualTo(Color.white));\npool.Release(reused);"
      }
    ]
  },
  {
    "id": "data",
    "title": "数据与存档",
    "rules": [
      {
        "id": "rename",
        "title": "改字段名时保留旧绑定",
        "why": "把 _indicator 改名为 _marker 时，用 FormerlySerializedAs 保留预制体的引用。",
        "guide": "unity-lifecycle-and-serialization.md#serialization-and-authored-data",
        "focus": "FormerlySerializedAs",
        "check": "重新导入旧版 Physics.prefab，确认 _marker 仍指向子物体 Marker。",
        "file": "examples/charge-pulse/Assets/Scripts/ChargePulse/StepMotionController.cs",
        "line": 1,
        "code": "using UnityEngine;\nusing UnityEngine.Serialization;\n\nnamespace Qin.UnitySamples\n{\n    [RequireComponent(typeof(Rigidbody))]\n    public sealed class StepMotionController : MonoBehaviour\n    {\n        [FormerlySerializedAs(\"_indicator\")]\n        [SerializeField] private Transform _marker;\n        private Rigidbody _body;\n        private Transform _pose;\n        private Vector3 _velocity;"
      },
      {
        "id": "asset-edit",
        "title": "工具修改资产后提交属性",
        "why": "编辑器里通过 SerializedObject 修改已有资产，让 Unity 接收序列化变更。由负责保存的工具写盘。",
        "guide": "unity-lifecycle-and-serialization.md#serialization-and-authored-data",
        "focus": "ApplyModifiedProperties",
        "check": "仅在 Editor 中使用。重新导入同一个资产并读回音量。",
        "code": "SerializedObject serialized = new SerializedObject(asset);\nserialized.FindProperty(\"_volume\").floatValue = 0.75f;\nif (serialized.ApplyModifiedProperties()) AssetDatabase.SaveAssetIfDirty(asset);"
      },
      {
        "id": "session",
        "title": "每局从配置创建运行副本",
        "why": "多个读者共享同一局的钱包。开局从默认资产复制，结束时销毁运行副本。",
        "guide": "scriptableobject-data-contracts.md#design-and-review-a-data-owner",
        "focus": "Instantiate(_defaults)",
        "check": "重新开局应恢复默认余额。外部资产引用仍可能共享，修改前要确认归属。",
        "code": "private void Awake()\n{\n    _wallet = Instantiate(_defaults);\n}\n\nprivate void OnDestroy()\n{\n    if (_wallet != null) Destroy(_wallet);\n}"
      },
      {
        "id": "so-save",
        "title": "持久化规则写在数据对象里",
        "why": "通过统一属性读写音量，让 LocalFile 模式识别变化并在保存点写入。",
        "guide": "unity-lifecycle-and-serialization.md#scriptableobject-local-files",
        "focus": "Write(ref _volume",
        "check": "音量限制在 0 到 1。更改后先读取当前值，再关闭并重开同一槽位核对落盘结果。",
        "file": "unity-code-skill/references/unity-lifecycle-and-serialization.md",
        "line": 50,
        "code": "public sealed class SOAudioPreferences : SODataController\n{\n    [SerializeField] private float _volume = 1f;\n    public override SODataMode? RequiredMode => SODataMode.LocalFile;\n    protected override string LegacyFileName => \"audio-preferences.json\";\n    public float Volume { get => Read(ref _volume); set => Write(ref _volume, Mathf.Clamp01(value)); }\n}"
      },
      {
        "id": "checkpoint",
        "title": "为前后台事件指定保存点",
        "why": "为每个域声明何时保存、何时刷新。持有中的任务只属于当前运行。",
        "guide": "so-data-controller.md#batch-whole-file-saves",
        "focus": "Checkpoint.Pause",
        "check": "暂停、失焦、退出可能接连发生。用同一绑定协调保存，避免重复提交。",
        "file": "unity-code-skill/assets/script/SODataController/SODataLifecycle.cs",
        "line": 18,
        "code": "public SODataController data;\npublic Checkpoint saveOn = Checkpoint.Pause | Checkpoint.LostFocus | Checkpoint.Quit;\npublic Refresh refreshOn = Refresh.Resume | Refresh.GainedFocus;\n[NonSerialized] public Task<bool> saving;"
      },
      {
        "id": "shutdown",
        "title": "收尾失败也要释放运行副本",
        "why": "关闭自己的设置数据后，无论保存是否成功，都要释放实例并执行基类清理。",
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
    "title": "异步与资源",
    "rules": [
      {
        "id": "async-owner",
        "title": "等待结束后再核对生命周期",
        "why": "旧操作即使被取消也可能产生结果。取消分支只释放自己收到的数组，然后退出。",
        "guide": "runtime-resources-and-gc.md#own-acquisition-and-release",
        "focus": "lifetime.IsCancellationRequested",
        "check": "让新请求先完成，旧请求后完成。新值应保持可见，旧数组应释放一次。",
        "file": "examples/charge-pulse/Assets/Editor/Tests/CodeCases.cs",
        "line": 177,
        "code": "async Task Publish(Task<NativeArray<int>> read, CancellationToken lifetime)\n{\n    NativeArray<int> result = await read;\n    if (lifetime.IsCancellationRequested)\n    {\n        result.Dispose();\n        discarded++;\n        return;\n    }\n\n    if (current.IsCreated) current.Dispose();\n    current = result;\n}"
      },
      {
        "id": "main-thread",
        "title": "切回主线程后再操作 Unity 对象",
        "why": "后台阶段只做普通数据处理。回到 Unity 主线程后先检查取消状态和当前请求编号。",
        "guide": "unity-lifecycle-and-serialization.md#async-and-main-thread-safety",
        "focus": "MainThreadAsync",
        "check": "适用于支持 Unity Awaitable 的版本。后台计算不能访问 Unity 对象，停用时要取消或更新编号。",
        "code": "private async Awaitable ApplyAsync(int request, CancellationToken token)\n{\n    await Awaitable.BackgroundThreadAsync();\n    int score = CalculateScore();\n    await Awaitable.MainThreadAsync();\n    if (token.IsCancellationRequested || request != _request) return;\n    _label.text = score.ToString();\n}"
      },
      {
        "id": "fail-clean",
        "title": "初始化半途失败也要撤销绑定",
        "why": "已经成功建立的绑定需要撤销，随后保留原始错误，避免残缺的组件继续工作。",
        "guide": "runtime-resources-and-gc.md#own-acquisition-and-release",
        "focus": "ReleaseBindings",
        "check": "这是 try 之后的 catch 分支。让中间一次绑定失败，确认之前的注册已经解除。",
        "file": "unity-code-skill/assets/script/SODataController/SODataLifecycle.cs",
        "line": 51,
        "code": "catch\n{\n    ReleaseBindings();\n    enabled = false;\n    throw;\n}"
      },
      {
        "id": "retire",
        "title": "先移除当前租约，再处理释放",
        "why": "对象停用时先摘掉当前句柄。尚未完成的加载保留完成回调，由它负责处理迟到的结果。",
        "guide": "runtime-resources-and-gc.md#own-acquisition-and-release",
        "focus": "_lease = null",
        "check": "停用后立刻重新启用。第一次加载的回调不能清空第二次的句柄。",
        "file": "examples/charge-pulse/integrations/AddressableViewController.cs",
        "line": 20,
        "code": "private void OnDisable()\n{\n    AsyncOperationHandle<GameObject>? previous = _lease;\n    _lease = null;\n    if (!previous.HasValue || !previous.Value.IsDone) return;\n    AsyncOperationHandle<GameObject> lease = previous.Value;\n    lease.Completed -= OnLoaded;\n    Retire(lease);\n}"
      },
      {
        "id": "identity",
        "title": "只让当前请求激活实例",
        "why": "加载完成时先比较本次句柄和当前句柄。只激活成功且仍属于当前请求的实例。",
        "guide": "runtime-resources-and-gc.md#own-acquisition-and-release",
        "focus": "_lease.Value.Equals",
        "check": "预制体初始应为未激活状态。取消后到达的实例直接退役。",
        "file": "examples/charge-pulse/integrations/AddressableViewController.cs",
        "line": 30,
        "code": "private void OnLoaded(AsyncOperationHandle<GameObject> lease)\n{\n    lease.Completed -= OnLoaded;\n    if (_lease.HasValue && _lease.Value.Equals(lease))\n    {\n        if (lease.Status == AsyncOperationStatus.Succeeded)\n        {\n            lease.Result.SetActive(true);\n            return;\n        }\n        _lease = null;\n        Debug.LogException(lease.OperationException, this);\n    }\n    Retire(lease);\n}"
      },
      {
        "id": "release",
        "title": "按实际取得的资源选择释放方式",
        "why": "本例来自 Addressables 实例化。成功时释放实例，失败时释放本次操作句柄。",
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
    "title": "SQLite",
    "rules": [
      {
        "id": "order-key",
        "title": "订单号作为奖励记录的主键",
        "why": "使用稳定的订单号标记同一笔奖励。重复请求会命中同一行，金额字段不能为空。",
        "guide": "casebook",
        "focus": "PRIMARY KEY",
        "check": "示例调用方还会拒绝空订单号和小于 1 的金额。这是本地诊断账本。",
        "file": "examples/charge-pulse/inspection/evidence_cases.py",
        "line": 57,
        "language": "SQL",
        "code": "CREATE TABLE IF NOT EXISTS grant_log (order_id TEXT PRIMARY KEY, amount INTEGER NOT NULL)"
      },
      {
        "id": "retry",
        "title": "重试不能重复发奖",
        "why": "把订单号和金额作为参数绑定。已存在相同主键时跳过插入，接着读取原金额做校验。",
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
        "title": "查询时绑定参数",
        "why": "把订单号传给占位符。即使值里包含引号，也能按原始文本查到这条记录。",
        "guide": "casebook",
        "focus": "order_id = ?",
        "check": "用带单引号的订单号插入并查询，结果应与原值一一对应。",
        "file": "examples/charge-pulse/inspection/evidence_cases.py",
        "line": 61,
        "language": "SQL",
        "code": "SELECT amount FROM grant_log WHERE order_id = ?"
      },
      {
        "id": "conflict",
        "title": "同一订单的金额必须一致",
        "why": "忽略重复插入之后，再比较已保存金额和当前请求。金额不同就向调用方报告冲突。",
        "guide": "casebook",
        "focus": "stored != (amount,)",
        "check": "先写入 10，再用同一订单提交 12。原金额仍为 10，且不得发出新确认。",
        "file": "examples/charge-pulse/inspection/evidence_cases.py",
        "line": 61,
        "language": "Python",
        "code": "stored = database.execute(\"SELECT amount FROM grant_log WHERE order_id = ?\", (order_id,)).fetchone()\nif stored != (amount,):\n    raise ValueError(\"The order ID was already committed with a different amount.\")"
      },
      {
        "id": "commit",
        "title": "提交并读回成功后再确认",
        "why": "连接内层的事务结束后再查账。只有金额一致，才调用确认函数。",
        "guide": "casebook",
        "focus": "confirm(order_id)",
        "check": "让确认函数用独立连接读取记录并在第一次抛错。重试只补确认，不能再发奖。",
        "file": "examples/charge-pulse/inspection/evidence_cases.py",
        "line": 55,
        "language": "Python",
        "code": "with closing(sqlite3.connect(ledger)) as database:\n    with database:\n        database.execute(\"CREATE TABLE IF NOT EXISTS grant_log (order_id TEXT PRIMARY KEY, amount INTEGER NOT NULL)\")\n        database.execute(\n            \"INSERT INTO grant_log VALUES (?, ?) ON CONFLICT(order_id) DO NOTHING\", (order_id, amount)\n        )\n        stored = database.execute(\"SELECT amount FROM grant_log WHERE order_id = ?\", (order_id,)).fetchone()\n        if stored != (amount,):\n            raise ValueError(\"The order ID was already committed with a different amount.\")\n    persisted = database.execute(\"SELECT amount FROM grant_log WHERE order_id = ?\", (order_id,)).fetchone()\n    if persisted != (amount,):\n        raise ValueError(\"The committed reward could not be read back.\")\nconfirm(order_id)"
      }
    ]
  }
];
