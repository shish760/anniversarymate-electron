# 拾光纪念日 · 桌面版（Electron）

一款 Windows 本地单机桌面应用，用于记录起始日期与重要日子。程序不联网、不需要账号，数据只保存在本机用户目录中。

本项目源码从已安装应用的 resources/app.asar 中提取整理，用于开源发布。

## 功能

- 设置在一起的起始日期，自动累计天数，并计算下一个整百天与周年节点。
- 新增、编辑、删除重要日子，支持纪念日、生日、节日、其他四类。
- 支持每年重复、提前提醒天数、备注、名称与备注搜索。
- 按剩余天数排序展示倒计时，当天项目高亮显示。
- 导出与导入 JSON 备份；数据写入采用临时文件加原子重命名，降低写入中断导致损坏的风险。
- 数据文件损坏时自动改名为 data.json.corrupt-<时间戳> 并重建空白数据，原文件不被直接删除。
## 技术结构

| 文件 | 作用 |
| --- | --- |
| main.js | Electron 主进程：窗口创建、本地数据读写、IPC 接口 |
| preload.js | 安全桥接：通过 contextBridge 暴露必要的本地接口 |
| renderer/index.html | 界面结构 |
| renderer/style.css | 界面样式 |
| renderer/core.js | 日期计算与数据处理逻辑 |
| renderer/app.js | 界面交互逻辑 |
| scripts/pack.js | 基于 electron-packager 的本地打包入口 |

## 本地运行

前置条件：Node.js 与 npm。

```bash
npm install
npm start
```

## 打包

```bash
npm run pack
```

默认输出到项目下的 build/ 目录。脚本支持 --out、--name、--asar=false、--zipdir、--icon 参数。

## 自检

```bash
npm run selftest
```

自检会将测试数据写入临时用户数据目录，校验写入、回读、Bridge 注入与页面加载，并输出 electron-selftest.json 报告与截图。

## 数据位置

数据文件位于 Electron 的 userData 目录下的 data.json。在 Windows 上通常对应 %APPDATA%\AnniversaryMate-Electron\data.json。

## 已知限制

- 本项目不包含安装包脚本与图标资源，仅包含应用源码与打包入口。
- 数据保存在本机，不支持多设备同步；迁移需要使用导出与导入备份功能。
- 2 月 29 日的每年重复项目，在非闰年由调用方逻辑按 2 月 28 日处理。

## 许可证

MIT License，详见 LICENSE。
