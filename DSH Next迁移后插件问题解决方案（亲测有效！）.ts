知识补充：一般文件夹的复制粘贴与DSH的复制粘贴有区别吗？答案：有！
一般文件夹复制粘贴=复制粘贴
DSH复制粘贴=内容复制粘贴（和一般文件夹一致）+文件链接的复制粘贴（指向哪里？）
从上面比较中：我们得知：尽管DSH的文件夹已经迁移，但文件链接仍然指向原来的老地方，因此，“链接断层”才是导致DSH数据目录迁移后，问题（尤其是插件问题频出）
频出的根本原因！（补充：虽然dsh能够下载众多dsh数据迁移的插件，但是，鉴于以上原因，这并不能保证dsh迁移后，迁移插件还能不能正常使用！）
因此，我们建议搭配DSH Next客户端以及系统Powershell终端以解决此项问题
（补充：DSH Next属于加强版DSH客户端，虽然能够减轻用户键盘输入命令符的负担，但这未能有效解决所有问题，例如DSH迁移后插件异常的问题）

DSH Next下载链接：https://www.dshdesktop.cn/

（先下载，DSH Next自带的功能把dsh数据目录迁移到指定目录，如D盘，然后创建一个新的Profile,最后再用powershell严格按顺序执行以下步骤！请仔细阅读以下
内容并严格按顺序执行以下步骤！）（Powershell命令可直接复制粘贴！）
第一部分-pnpm卸载与重装
第1步：彻底卸载现有pnpm
一、移除全局包
pnpm ls -g

二、卸载 pnpm 本体
npm uninstall -g pnpm

三、删除C盘旧的store
Remove-Item -Recurse -Force "C:\Users\Tgfgh\AppData\Local\pnpm\store\v11"

四、清理其他残留（缓存、状态、全局配置）
# 缓存目录通常在这里
Remove-Item -Recurse -Force "$env:LOCALAPPDATA\pnpm-cache" -ErrorAction SilentlyContinue
Remove-Item -Recurse -Force "$env:LOCALAPPDATA\pnpm-state" -ErrorAction SilentlyContinue
# 全局配置文件（如果有的话）
Remove-Item -Force "$env:APPDATA\pnpm\config\rc" -ErrorAction SilentlyContinue

五、清理环境变量（如果有残留-最好执行，保险！）
[Environment]::GetEnvironmentVariable('PNPM_HOME','User')  # 看看是否有值
# 如果有，删除它
[Environment]::SetEnvironmentVariable('PNPM_HOME',$null,'User')

第2步：重新安装 pnpm
重新打开一个全新的 PowerShell 窗口（让环境变量干净），然后安装：
npm install -g pnpm
安装后验证版本：
pnpm -v

第3步：将 store 全局重定向到 D 盘
pnpm config set store-dir D:\.pnpm-store\v11 --global
验证是否写入成功：
pnpm config get store-dir
（必须输出 D:\.pnpm-store\v11）

第4步：处理 DSH profile 里的旧配置
打开 D:\dsh-home\profiles\desktop\pnpm-workspace.yaml，把 storeDir 那一行改成 D 盘：
storeDir: D:\.pnpm-store\v11

第 5 步：重建 DSH profile 的依赖
因为旧的 node_modules 是基于 C 盘 store 构建的，必须重建。先彻底退出 DSH，然后：（powershell）
cd D:\dsh-home\profiles\desktop
Remove-Item -Recurse -Force node_modules
Remove-Item -Force pnpm-lock.yaml
pnpm install
重建完成后，可以检查 node_modules/.modules.yaml 里的 storeDir 字段，确认它已经指向 D:\.pnpm-store\v11。

第二部分：接入从其它设备中拷贝过来dsh本地插件
第1步：接入前的两项检查
（1）确认 DSH_HOME 仍指向 D 盘
新开一个终端，确认环境变量没有因重装 pnpm 而意外回退：
echo $env:DSH_HOME
必须显示 D 盘路径。如果为空或指回 C 盘，先修正再继续：
（2）确认你要接入的是哪个 profile
这是最容易出错的地方：
(1)Web 版（通过 npx @deepseek-ai/dsh web 或浏览器访问）：使用 --profile web。
(2)桌面版（DSH Next.exe 应用）：使用 --profile desktop。但需要注意，
桌面版 profile 通常由 Electron 应用独占管理，命令行执行 dsh plugin --profile desktop add 可能会被直接拒绝
（报错 profile "desktop" is managed exclusively by the Electron application）。
因此，用DSH Next新建一个Profile很关键！
下面以命令行接入 桌面版(profile名称-workspace) 版插件为例。

第2步：核心接入命令：从本地目录安装（dsh插件源码在index.ts文件中，要下载VS Code/Sublimetxet才能读取！）
假设你的插件源码在 D:\my-plugins\my-dsh-plugin(路径为含有package.json和index.ts文件的那层)（强烈建议放在 D 盘，与 DSH_HOME 同盘，避免之前遇到的跨盘链接问题）。
在 PowerShell 中，不需要先 cd 到插件目录，直接执行（路径可以是绝对或相对）：
npx @deepseek-ai/dsh plugin --profile workspace add "D:\my-plugins\my-dsh-plugin"

这条命令的实质是：
DSH 调用 pnpm，将你指定的本地目录以 link:（软链接） 的方式装入 profiles/workspace 的依赖里，
并自动把这个插件追加到 dsh.profile.bundles 注册清单中。
link: 方式意味着你修改插件源码后，重启 Web UI 就能生效，无需重复 add。

第3步：验证“静态注册”是否成功
add 命令成功不等于插件已经进入加载队列。用 --dump-config 做静态验证：（powershell）
npx @deepseek-ai/dsh --profile web --dump-config

第4步：让插件“动态”生效
dsh.profile.bundles 清单只在 profile 启动时读取一次。因此 add 和静态验证通过后：
（1）重启 DSH Web 服务（停掉旧的 npx @deepseek-ai/dsh web 进程，重新启动）。
（2）浏览器强制刷新（Ctrl+F5），排除客户端缓存干扰。
之后，如果该插件有工具或侧边栏入口，就应该出现了。以后修改源码，也只需要重启 Web UI 并硬刷新即可。

注意：两个关键点
（1）桌面版与 Web 版隔离：在 web profile 里装的插件，不会出现在桌面版应用里；反之亦然。请根据你实际使用的客户端选择对应的接入方式。
（2）如果插件没有 dsh.bundle 声明：它可能只是一个库，而不是可直接启用的插件。你需要检查插件源码的 package.json，确认 dsh 字段下是否有 bundle 声明。
没有的话，它即使被 add 进去，也不会产生任何界面或功能效果。

第三部分：查看插件只想哪里？
 第一层：确认 pnpm 的 Store 指向 D 盘（参见“第一部分”相关内容，在这里不再做多余的赘述）
 第二层：检查插件在 node_modules 中的链接形态
DSH 插件在 node_modules 里通常以符号链接（symlink）形式存在，指向插件的真实源码目录或 pnpm 的 store。
（1）定位插件目录：在powershell先输入：cd D:\dsh-home\profiles\worspace\node_modules（进入文件）
（2）查看链接目标：
1.如果是符号链接（快捷方式）：在 PowerShell 中运行 Get-Item .\你的插件名 | Select-Object Target或LinkType，输出的 Target 就是它指向的
真实路径。
补充：输出结果有两种：
第一种：本地插件（LinkType输出-SymbolicLink/Junction-本地开发链接）：Target有显示（内容：插件的文件路径）
第二种：网络插件（LinkType输出-如从插件市场/其他索引源安装的-硬链接）：Target显示“空”，这是正常的
2.如果想知道它链到了哪个 Store：可以顺着链接一直追溯，或者在 .node_modules\.modules.yaml 里查找该包对应的记录。

 第三层：验证 DSH 的注册状态（最终确认）
插件在 node_modules 里不够，还必须被 DSH 正式注册才算“接入成功”。
（1）检查 dsh.profile.bundles 清单：打开 D:\dsh-home\profiles\desktop\package.json，查看 dsh.profile.bundles
数组里是否包含了你的插件名。只有出现在这个清单里，DSH 启动时才会尝试加载它。
（2）使用 --dump-config 静态验证：先cd进入文件目录，再运行 npx @deepseek-ai/dsh --profile desktop --dump-config，在输出中搜索你的插件名。
这是确认注册链是否打通的最直接方式。
完成以上三层检查后，你就能清晰地知道：pnpm 的 store 是否在 D 盘、插件链接是否指向了预期的位置，以及 DSH 是否成功识别到了这个插件。



