# Prosody Stage — 英语语调与韵律可视化网页播放器

> **看见声音的节奏与音调**：用**文字宽度**呈现音节长短，用**文字高度与起伏**呈现真实音高与升降调。

![Prosody Stage 界面效果图](docs/screenshot.png)

*上图展示实时效果：宽字 = 拖长重读音节，高字 = 高音/升调，配合音高曲线、音节着色、生词标绿与离线英汉双语悬浮词典。*

支持 **NPR 栏目与播客自动拉取**、**任意音频播客 RSS（无字幕自动本地 Whisper 识别）**、**纯文本文章 RSS（神经语音合成朗读）**、**YouTube 视频内嵌播放 + 韵律字幕**、**本地音频导入**、**离线收藏（音频与文章本地持久化）**、**7 天浏览历史**、**多格式电子书阅读与原位 AI 翻译导出（PDF / DjVu / EPUB / FB2 / MOBI / AZW）**、**英汉逐句对照**、**离线音标模式**、**口语跟读实时对比打分**以及**个人音色替换（OpenVoice V2 / Seed-VC）**。

---

## 快速开始（Windows / macOS / Ubuntu）

唯一前提：电脑已安装 **Python 3.10 – 3.13**（无需手动安装 `ffmpeg` 或 Git，脚本会自动准备所需依赖与内置 `ffmpeg`）。

### Windows（小白零命令行教程）

1. **安装 Python**（如已安装可跳过）：
   - 打开 [Python 官网下载页](https://www.python.org/downloads/windows/)，下载 **Python 3.11 / 3.12 / 3.13** 安装包（Windows installer 64-bit）。
   - 双击安装时，**务必勾选最底部的 `Add python.exe to PATH`**，然后点 `Install Now` 完成安装。
2. **下载本项目压缩包（不需要安装 Git）**：
   - 方式一：点击本页面右上角绿色按钮 **`<> Code`** → 选择最下方的 **`Download ZIP`**。
   - 方式二：直接点击这里下载 → [prosody-player-main.zip](https://github.com/marlonche/prosody-player/archive/refs/heads/main.zip)
   - 下载完成后右键 **全部解压缩** 到本地文件夹（例如 `D:\prosody-player`）。
3. **双击一键运行**：
   - 打开解压后的文件夹，找到 **`start.bat`**（若系统隐藏了扩展名，显示为 `start`，类型为“Windows 批处理文件”）并**双击运行**。
   - 若弹出 Windows 安全提示，点 **「更多信息」→「仍要运行」**。
   - **首次运行**会自动在黑色窗口里创建虚拟环境并下载安装依赖（需要联网，约 2–5 分钟，请耐心等待不要关闭窗口），装完后会自动打开浏览器进入 `http://127.0.0.1:8765`。
   - **以后每次使用**：直接双击 `start.bat` 即可秒开；用完关闭黑色窗口即可停止服务。

### Windows（命令行方式）

如果你习惯使用命令行，在 **PowerShell** 中运行：

- **已安装 Git**：
  ```powershell
  git clone https://github.com/marlonche/prosody-player.git
  cd prosody-player
  .\start.bat
  ```
- **未安装 Git（使用系统自带 PowerShell 下载解压）**：
  ```powershell
  Invoke-WebRequest -Uri "https://github.com/marlonche/prosody-player/archive/refs/heads/main.zip" -OutFile "prosody-player.zip"
  Expand-Archive -Path "prosody-player.zip" -DestinationPath "." -Force
  cd prosody-player-main
  .\start.bat
  ```

### macOS / Ubuntu（命令行）

```bash
git clone https://github.com/marlonche/prosody-player.git
cd prosody-player
```

- **macOS**：双击 `start.command`，或在终端运行 `./start.sh`
- **Ubuntu / Linux**：运行 `bash start.sh`
  > 若全新 Ubuntu 提示缺少虚拟环境模块，先执行一次：`sudo apt update && sudo apt install -y python3-venv`

### 独立桌面应用模式（点击图标启动，关闭窗口即自动停服务）

不想开着终端黑框或普通浏览器标签页，可一键安装桌面应用图标（**优先使用原生桌面窗口** `pywebview`——macOS WKWebView / Windows Edge WebView2 / Linux WebKitGTK，自带专属 Dock/任务栏图标与原生保存弹窗；若原生组件不可用则自动回退为 Chrome / Edge 独立应用窗口）：

- **macOS**：运行 `python3 install_app.py`（加 `--desktop` 可同时在桌面放一份），在 `~/Applications` 生成带独立签名的原生 **`Prosody Stage.app`**，可拖进程序坞（Dock）或通过 Spotlight 打开；点窗口左上角红叉或 `Cmd+Q` 立即停止后台服务。
- **Windows**：双击 **`install_app.bat`**（或运行 `python install_app.py`），自动在桌面创建无黑框的 **`Prosody Stage`** 快捷方式图标；关闭窗口即自动退出后台。
- **Ubuntu / Linux**：运行 `python3 install_app.py`，在应用菜单生成 **`Prosody Stage`** 图标并可固定到侧边栏。
- 如需局域网其他设备同时访问，安装图标时附加 `--lan`（例如 `python3 install_app.py --lan`）；如需强制使用 Chrome/Edge 模式，启动 `desktop_app.py` 时可加 `--chrome`。

### 共享给局域网其他设备访问（手机 / 平板 / 其他电脑）

三个平台统一加上 **`--lan`** 参数即可（其他参数说明可运行 `-h` 查看）：

- **Windows**（PowerShell 或 CMD）：
  ```cmd
  .\start.bat --lan
  ```
- **macOS / Ubuntu**：
  ```bash
  ./start.sh --lan
  ```

然后在同一 Wi-Fi / 局域网下的其他设备浏览器打开 `http://<本机局域网IP>:8765` 即可：
> - **Windows 查看 IP**：命令行运行 `ipconfig` 看 **IPv4 地址**；首次启动若弹出防火墙提示，勾选「专用网络」并点击**允许访问**（否则在防火墙入站规则中放行 TCP `8765` 端口）。
> - **macOS / Ubuntu 查看 IP**：终端运行 `ifconfig` 或 `hostname -I`。

> **提示**：
> - 首次下载并分析新节目时，程序会自动从 Hugging Face 下载 `facebook/wav2vec2-base-960h` 语音对齐模型（约 360 MB）并缓存到本地。
> - **「我的音色」默认使用轻量快速的 OpenVoice V2（约 125 MB）**，如需更高音质可运行 `./start.sh --seedvc`（Windows：`.\start.bat --seedvc`）切换到 **Seed-VC（约 2.3 GB）**；一旦显式指定过 `--openvoice` 或 `--seedvc`，后续不带参数启动会沿用上次选择，直到再次显式指定（临时跳过检查可加 `--skip-vc`）。
> - 受浏览器安全限制，非 HTTPS 的局域网地址无法调用麦克风，因此局域网其他设备可正常使用**听力、查词、标绿与 YouTube 播放**，**口语练习（麦克风）**请在本机 `http://127.0.0.1:8765` 使用。

---

## 核心功能

1. **多来源内容导入**
   - **NPR 大类自动节目单**：左侧「NPR」页签统一整合 NPR 五大新闻栏目（All Things Considered、Morning Edition、Weekend Edition Sat/Sun、Fresh Air）及四大王牌播客（Up First、Planet Money、Throughline、Short Wave），支持最新一期总览、按子栏目筛选、搜索与本地缓存管理（悬停右上角红 `✕` 删除）。
   - **播客 RSS 订阅（源下拉筛选 + 自动本地 Whisper 识别字幕）**：在侧边栏切到 **「播客」** 即可粘贴订阅任意标准 RSS / Atom 播客链接，保留「全部」「已下载」筛选并将所有订阅源整合在下拉列表中便于管理长标题源（内置 **BBC**、**VOA**、**PBS**、**NYT**、**TAL**、**Freakonomics**、**TED** 等精选一键订阅预设）；优先拉取 Podcasting 2.0 官方文稿或 NPR / This American Life 官网逐字稿，无文稿时自动使用本地离线 Whisper（`openai/whisper-small.en`，首次使用自动下载并缓存至 `models/`，无需额外依赖）生成带标点英文字幕并完成韵律对齐。
   - **纯文本文章 RSS 订阅（自动探测 RSS + 源下拉筛选 + 原刊风格阅读 + 右侧双栏词典与高亮笔记 + 本地 AI 摘要与全文翻译 + 可选神经语音合成）**：在侧边栏切到 **「文章」** 即可订阅任意英文新闻、专栏、博客或 Substack 的纯文本 RSS / Atom 源（支持直接粘贴博客或网站主页链接自动发现 RSS/Atom 地址，所有已订阅源收纳于统一源下拉列表；内置 **BBC**、**CBC**、**ABC AU**、**NPR**、**Ars**、**The Verge**、**TechCrunch**、**MIT Tech**、**Aeon** 等免费全文源一键预设）；点击文章**立即进入原出处报刊/杂志风格排版阅读**（支持 Twilight / 浅色纸面切换，保留配图、小标题、行内粗体/斜体与引用，遇仅提供摘要的 RSS 源自动提示跳转原网页；支持按需调用本地 Ollama 生成**中英双语要点 AI 摘要**及**保持原文排版的全文中文 AI 翻译**并本地缓存，可在中文译文与英文原文间一键切换；右侧空白区以极简图标 Tab 集成**词典翻译**（始终保留上次查词/译文，双击或划选正文自动切回并展示离线词典释义、美/英发音、Google 翻译、对齐 AI 译文，以及检测到本地 Ollama 时自动流式输出的**结合段落语境的 AI 精讲**——涵盖语境义、常用搭配、地道替换/口语表达、反义/误区与文化背景，书籍阅读页同样支持）与**5 色高亮笔记**（持久化保存、筛选跳转、导出 Markdown，添加高亮或笔记后自动离线保存正文/配图并加入收藏），**不自动合成语音**），需要精听时点击顶部语音合成图标才按需通过 `edge-tts`（美音/英音可选）合成本地 MP3 并做韵律对齐，且文章阅读页与韵律播放页之间支持**双向阅读/播放位置自动同步**。
   - **YouTube 内嵌视频 + 韵律字幕**：粘贴带英文字幕（人工或自动）的 YouTube 链接，仅下载轻量化音轨做本地对齐与音高分析，画面通过 YouTube IFrame 播放器同步播放（支持小窗 / 中窗 / 大窗 / 隐藏画面，不支持的倍速自动置灰，默认自动关闭 YouTube 内置字幕，遇禁止嵌入视频自动回退本地音轨）。
   - **可选去背景音乐（Demucs 人声分离）**：YouTube 导入与本地上传对话框均提供「整轨去除背景音乐」开关（默认关闭）；开启后可在连续播放时随时一键切换 **「纯人声 / 含背景音」**（YouTube 模式下静音原画面并同步播放纯人声音轨）。关闭时，在已安装 `demucs` 的电脑上，暂停后点击 YouTube 单个单词仍可按需做局部人声分离去 BGM 并缓存（可随时一键开关「单字去 BGM」）。检测到 **NVIDIA CUDA / Apple Silicon MPS** 时启动脚本会自动安装 `demucs`；纯 CPU 机器可用 `.\start.bat --with-demucs`（或 `./start.sh --with-demucs`）按需安装。
   - **本地上传（无字幕自动 Whisper 识别）**：支持直接上传本地音频（MP3/WAV/M4A 等），英文文本为可选项——留空时自动调用本地离线 Whisper（`openai/whisper-small.en`）识别英文字幕（若勾选去背景音乐，优先对分离后的纯人声进行识别）并完成韵律对齐。
   - **离线收藏与 7 天浏览历史（音频与文章）**：
     - **收藏**：支持对任意来源的音频与文章一键收藏并持久化保存到本地（存于 `data/_favorites.json`），收藏文章会自动缓存正文与配图以便离线阅读，收藏未下载的 NPR / 播客音频会在后台自动下载并完成韵律对齐；支持按全部 / 音频 / 文章筛选，或一键连同本地离线文件彻底删除。
     - **历史**：自动记录最近 7 天浏览过的音频与文章（不含书籍，存于 `data/_history.json`），按浏览时间倒序排列并支持按全部 / 音频 / 文章筛选，点击条目与收藏行为一致。
   - **多格式电子书库与阅读器（Book）**：
     - **支持格式与导入方式**：支持 **PDF、DjVu（需系统已安装 `djvulibre`）、EPUB、FB2（含 `.fb2.zip`）、MOBI、AZW / AZW3（含 KF8、PRC、AWZ；受 DRM 加密的 Kindle 文件需先去除 DRM）**；支持**上传文件**与**直接关联本机路径**（关联模式零冗余拷贝，移除书架不删除原文件）。
     - **目录、全文搜索、高亮笔记、引用浮窗与精确进度记忆**：自动解析多级目录（TOC）并支持搜索跳转；自动保存并恢复每本书精确到行位置的阅读进度（PDF / DjVu 记忆页码与页内位置，流式章节书籍记忆章节与段落行偏移）；支持在 PDF / DjVu 与 EPUB / FB2 / MOBI / AZW 中**选中文本进行 5 色高亮标注与添加文字笔记**（持久化存于书籍目录，支持按颜色/仅笔记筛选、一键定位回原处及导出 Markdown 笔记）；PDF 支持 **正文全文搜索（`Cmd/Ctrl+F`，可选区分大小写、全字匹配及 `*`/`?` 通配符）** 与页内字符级精准高亮定位、**点击内部超链接及参考文献/图表/公式引用（如 `[12]`、`Fig. 3`、`Table 2`、`Eq. (5)`）浮窗预览**（支持微调预览区、一键跳转目标页与返回原位）；PDF / DjVu 支持 Retina 1:1 物理像素高清渲染、原生 Twilight 深色配色、适应宽度、全屏模式及透明文字层划词查词与翻译；流式电子书支持内嵌插图与划词查词/对照翻译。
     - **本地 Ollama AI 摘要、高亮笔记原位写入与副本导出**：
       - **统一 `data/` 即时持久化规则**：所有对原书的修改（包括 AI 翻译、彩色高亮与文字笔记），若原书不在 `data/` 目录下会自动复制一份到 `data/_books/<book_id>/` 内修改（不改动原位置文件）；若原书已在 `data/` 目录下（如上传的书籍）则直接原地修改。所有修改即时保存，可直接到 `data/` 目录用 Preview / Acrobat 等阅读器查看，也可在界面一键导出下载。
       - **跨页/跨章完整句自动扩展与已译段落管理**：点击 AI 翻译时，自动向前/向后查找到句号/问号/感叹号等完整句尾边界 `[A..B]`，将跨页/跨章残句拼接为完整句子连贯翻译后再按比例回填各页/各章（PDF 原位译文自动重定位原超链接/引用标注并匹配中文划词层）；导出按钮下方列出全部已翻译页面/章节段，支持一键跳转及删除单段翻译恢复原文（保留高亮与笔记）。
       - **原位排版修改与标准 PDF 批注**（DjVu 保持纯文本译文视图与外置标注）：PDF 支持无损擦除原文并原位回填中文（保留原书插图、矢量图表、公式、悬挂缩进、相对字号及行内粗体/斜体，内嵌精简宋体/Times/Arial 子集），同时将高亮与笔记即时写入标准 PDF `/Highlight` 注释（Preview / Acrobat / Zotero / Sioyek 通用可见）；EPUB / FB2 / MOBI / AZW 同步维护带完整插图、译文与高亮笔记的 `.epub` / `.fb2` 文件。

2. **真实声学分析引擎**
   - 使用 `wav2vec2-base-960h`（自动启用 Apple Silicon MPS / NVIDIA CUDA / CPU）执行两阶段全局锚点 + 字符级 Viterbi CTC 强制对齐，结合 `|` 词分隔符与 20ms 能量包络精准定位词边界。
   - 使用 `praat-parselmouth` 提取 10ms 精度基频（F0），按说话人中位数做半音归一化。

3. **四种韵律显示模式 + 音标 / 原文切换**
   - **1 行模式**：超大视野突出重音与调型。
   - **2 行模式**：3D 立体滚轴过渡，读到倒数第 4 个词时平滑向上滚转并提前呈现下一行。
   - **连续滚动模式**：当前词居中高亮变形，文本连续向左平滑推进。
   - **听写模式**：听力模式下随发音逐词/逐音节浮现变形文字，播完后可一键从头重播（保持变形）或清空重听；口语练习模式下直接显示全部变形字形并叠加跟读对比。
   - **原文 / 音标切换**：一键切换离线 IPA 音标显示（基于内置 `ecdict.sqlite` + 屈折词元回退推导，零网络请求），与原文共享全部韵律渲染与查词功能。
   - 实时调节宽度/高度幅度，支持音高曲线、音节着色、原样对比（`N`）与听力全屏专注模式（`F` / `Esc`），所有设置自动本地持久化。

4. **精听、英汉对照与查词工具**
   - **左键点击单词**：试听该单词的音频片段并保持主进度不动（播放中点击会自动暂停并试听，`Cmd/Shift + 点击` 可跳转主进度）。
   - **简明双语悬浮词典**：内置 40 万词离线英汉词典（`models/ecdict.sqlite`），悬停显示音标、升调/降调标识及中英文简明释义；同时叠加透明连续文本层，支持 **macOS 三指取词** 与划选复制。
   - **英汉对照（`G`）**：按完整英文句子调用 Google Translate 后台顺序翻译并本地缓存（`data/<ep_id>/bilingual.json`），支持中英文搜索、生词标绿高亮与点击跳播。
   - **生词标绿（盲听友好）**：右键单词、`Option + 点击`，或闭眼盲听时直接按 **`M`** 键将当前词标绿（再次操作取消）；可在全文导航（`T`）中一键筛选「已标绿」句子集中复盘。
   - **倍速与循环**：支持 `0.25x`–`1.5x` 多档倍速（含 `0.35x` 等精听慢速）与单行循环（`L`）。

5. **口语跟读练习与「我的音色」替换（OpenVoice V2 / Seed-VC）**
   - **实时韵律跟读**：预先呈现原文韵律形态，麦克风实时采集你的语调与时长，以半透明青色波形和字母变形叠加对比，并按语调起伏、音节长短与跟读同步实时打分；支持「录制声音 / 静音 / 原声轻声伴读」切换及录音同步回放。
   - **提取我的音色 & 多音色切换**：在「口语练习」中录制 10~30 秒清晰人声并点击 **「提取我的音色」**，可为不同人命名保存多个音色档案（存于 `data/_voices/`，同名则覆盖更新）。播放时可在「原声」与已保存音色之间切换并按音频分别记住偏好（未合成过的音频默认使用原声），自动按说话人对齐基准音域与跨性别共振峰（保留原相对语调与时长），并按音色独立缓存为 `data/<ep_id>/myvoice_<voice_id>.m4a`（优先使用 Demucs 纯人声轨）；默认使用 **OpenVoice V2**，也可通过 `./start.sh --seedvc` 切换并记住 **Seed-VC**。

---

## 目录结构

- `server.py` — 本地异步 Web 服务（`aiohttp`，支持 HTTP Range 与本地配置/标绿持久化）
- `aligner.py` — `wav2vec2` CTC 强制对齐 + `Praat` 音高提取
- `npr_fetcher.py` — NPR 栏目抓取与音频/文稿下载
- `podcast_fetcher.py` — 通用播客 RSS / Atom 订阅管理、官方文稿解析与音频下载
- `article_fetcher.py` — 纯文本文章 RSS / Atom 订阅管理、网页正文提取、本地 Ollama AI 摘要/翻译与 `edge-tts` 神经语音合成
- `book_manager.py` — 多格式电子书库解析（PDF / DjVu / EPUB / FB2 / MOBI / AZW）、HiDPI Twilight 渲染、精确阅读进度持久化与跨页原位 AI 翻译副本导出
- `whisper_asr.py` — 本地离线 Whisper 英文语音识别模块（复用 `torch` + `transformers`）
- `youtube_fetcher.py` — YouTube 轻量化音轨与英文字幕下载解析（`yt-dlp`）
- `dictionary.py` — 离线英汉双语词典与离线 IPA 音标查询模块
- `translator.py` — 完整英文句子合并与后台顺序 Google Translate 翻译模块
- `vocal_separator.py` — 可选 Demucs 离线人声分离模块（整轨/单字去 BGM）
- `voice_converter.py` — 个人音色提取与双引擎零样本音色转换模块（OpenVoice V2 / Seed-VC）
- `setup_openvoice.py` — OpenVoice V2 轻量模型预下载脚本（默认引擎，约 125 MB）
- `setup_seed_vc.py` — Seed-VC 模型预下载脚本（`--seedvc` 音质优先引擎，约 2.3 GB）
- `models/ecdict.sqlite` — 40 万词离线精简英汉词典（46 MB，源自开源 ECDICT）
- `static/` — 前端播放器（HTML / CSS / JS）
- `start.sh` / `start.command` / `start.bat` — 跨平台一键启动脚本

## 致谢与开源协议

- 离线双语词典数据来源于开源项目 [ECDICT](https://github.com/skywind3000/ECDICT)（MIT License）。
- 语音强制对齐模型使用 Meta AI 的 `facebook/wav2vec2-base-960h`。
- 零样本音色转换使用开源项目 [OpenVoice V2](https://github.com/myshell-ai/OpenVoice)（默认，速度优先）与 [Seed-VC](https://github.com/Plachtaa/seed-vc)（可选，音质优先）。
- 本项目采用最宽松友好的 [MIT License](LICENSE) 开源，可自由使用、修改与分发。
