![幸运现场 Lucky Stage](docs/intro/hero.webp)

# 幸运现场 · Lucky Stage

一套可以自己部署的活动抽奖工作台。来宾扫码签到，主持人用手机控制开奖，投影大屏同步揭晓。两轮抽奖之间，还能让最多 10 位来宾用手机跑一场卡丁车。

[快速开始](#快速开始) · [界面预览](#界面预览) · [部署与备份](docs/maintenance/deployment.md) · [MIT 许可](LICENSE)

<p align="center">
  <img alt="Node.js 24+" src="https://img.shields.io/badge/Node.js-24%2B-339933?logo=node.js&logoColor=white" />
  <img alt="React 19" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white" />
  <img alt="PostgreSQL / PGlite" src="https://img.shields.io/badge/Database-PostgreSQL%20%7C%20PGlite-4169E1?logo=postgresql&logoColor=white" />
  <img alt="License MIT" src="https://img.shields.io/badge/License-MIT-f59e0b" />
</p>

## 第一次主持年会

先用「新建测试活动」生成虚构名单和礼品，把大屏窗口移到投影上。按下面的顺序走一遍，熟悉后再切换到正式活动。

![功能示意图 · 扫码签到、大屏抽奖、赛车互动](docs/intro/features.webp)

| 环节 | 主持人怎么做 | 来宾看到什么 |
| --- | --- | --- |
| 入场 | 导入 Excel 员工名单，或配置扫码报名字段。按需批量匹配照片 | 扫码填写报名信息 |
| 开奖 | 选奖品、部门和人数，点击开始，再停止揭晓 | 照片滚动，缺图时显示姓名卡。单轮最多 50 人 |
| 互动 | 切到「互动赛车」，打开房间，核对参赛席位后发车 | 手机横屏驾驶，大屏自动切镜并显示排名 |
| 领奖 | 核销礼品、导出中奖明细和中奖墙图片 | 在大屏查看本轮结果 |

**抽奖规则**　也可以先选一位来宾，按礼品剩余份数加权抽奖。来宾可凭个人抽奖码在开放时段自行抽取，与主持台共享库存。服务端在开始时保存结果，停止和重播只控制展示。断网后请用「查询并恢复本轮结果」。

**预设名额**　已保存轮次可以包含指定人员，其余名额随机抽取。指定来源保留在后台记录和导出中。承诺全随机的活动请确认指定人数为零。年会主题默认展示全名，投屏前请检查姓名打码设置。

![年会大屏揭晓，两位虚构来宾获得本轮奖品](docs/intro/reveal.webp)

## 手机开车，大屏看比赛

| 大屏自动导播 | 手机驾驶视角 |
| :---: | :---: |
| ![十人模拟赛的排名与赛道](docs/intro/race.jpg) | ![方向、漂移与氮气按键](docs/intro/phone.jpg) |

上图来自虚构选手的浏览器演练。打开 [本机单人试玩](http://localhost:3000/kart)，或在主持台创建多人房。四张赛道可选，手机支持按键和重力转向。主持人可以临时切换镜头，车手的视角不受影响。

- **纯热场**可不绑定奖品。绑定奖品后，主持人按名次确认发奖，会扣减库存并写入中奖记录，不消耗主抽奖机会。
- 手机和大屏需访问同一个服务地址。部署时将 `APP_ORIGIN` 设为设备可访问的地址，反向代理需支持 `/kart-socket` 的 WebSocket 升级。房间保存在内存中，重启服务后需重新开房。
- 安装 Chrome 和 FFmpeg 后，可执行 `npm run build && node scripts/kart-broadcast-demo.mjs`，用临时数据库生成十人模拟赛的无声录像，输出到 `test-results/`。正式活动前请用现场网络、真机和投影演练。

## 界面预览

以下为早期版本的功能截图，当前默认主题和部分按钮位置已有调整。

### 1. 管理后台与主持控制台

| 活动概览与双模式顶栏切换 | 主持控制台（彩排 / 自检 / 手机遥控） |
| :---: | :---: |
| ![活动概览](docs/screenshots/01-dashboard.png) | ![主持控制台](docs/screenshots/02-host-control.png) |

### 2. 现场投屏大屏（老虎机 / 照片滚动 / 中奖揭晓）

| 老虎机式多列奖品摇奖机 | 人物照片横向滚动抽奖 |
| :---: | :---: |
| ![老虎机式奖品摇奖机](docs/screenshots/03-slot-machine-stage.png) | ![人物照片滚动抽奖](docs/screenshots/04-photo-roll-stage.png) |

| 中奖结果揭晓与高清结果图导出 | 自助抽奖实时大屏（3×4 网格自动翻页） |
| :---: | :---: |
| ![中奖结果揭晓](docs/screenshots/05-winners-reveal-stage.png) | ![自助抽奖实时大屏](docs/screenshots/06-self-stage.png) |

### 3. 手机端凭码自助抽奖

<p align="center">
  <img src="docs/screenshots/07-self-service-mobile.png" alt="手机端凭码自助抽奖" width="320" />
</p>

### 4. 现场扫码报名与自定义字段

| 后台自定义字段与二维码配置 | 现场大屏欢迎页二维码与实时入池 |
| :---: | :---: |
| ![后台扫码报名设置](docs/screenshots/08-checkin-settings.png) | ![大屏扫码欢迎页](docs/screenshots/09-checkin-stage-welcome.png) |

<p align="center">
  <img src="docs/screenshots/10-checkin-mobile.png" alt="手机端现场扫码报名页" width="320" />
</p>

---

## 技术栈

| 层级 | 技术选型 |
| --- | --- |
| 前端 | React 19、TypeScript、Vite 6、Three.js、CSS 舞台动效 |
| 后端 | Node.js 24、Express 5、WebSocket、TypeScript (`tsx`) |
| 数据库 | 本地默认嵌入式 PostgreSQL（`@electric-sql/pglite`），生产无缝切换标准 PostgreSQL 16/17（`pg`） |
| 媒体与文档 | `sharp`（图片安全转码与校验）、`exceljs`（Excel 导入导出）、`qrcode`（手机主持台二维码） |
| 部署与运维 | Docker、Docker Compose、Caddy（自动 HTTPS）、一键快照备份/恢复脚本 |
| 质量保障 | Node Test Runner 单元与 API 集成测试、Playwright E2E 端到端测试、并发压力测试脚本 |

---

## 快速开始

### 方式一：本地零配置启动（推荐体验）

需要 **Node.js 24+**。从源码启动：

```bash
git clone https://github.com/mujingquan835/lucky-stage.git
cd lucky-stage
npm ci
npm run build
npm run local:start
```

- macOS 用户也可以直接双击项目根目录的 `启动抽奖工作台.command` 一键构建并后台启动。
- 启动后访问：**http://localhost:3000**
- 首次启动会自动在根目录生成 `.env` 文件，默认管理员账号为 `admin`，随机生成的初始密码保存在 `.env` 的 `ADMIN_PASSWORD` 字段中（不会在页面或日志中明文打印）。
- 本地默认使用 `data/pglite` 持久化数据库和 `data/uploads` 文件目录，重启后数据完整保留。
- 查看后台服务状态：`npm run local:status`；如需前台调试运行：`npm start`。

> **提示**：同一个 PGlite 本地数据目录同一时间仅支持单个进程打开，执行本地数据备份前请先停止应用。

### 方式二：Docker Compose 生产部署（PostgreSQL + HTTPS）

1. 复制并配置环境变量：

```bash
cp .env.example .env
# 编辑 .env，填写 ADMIN_PASSWORD、POSTGRES_PASSWORD、APP_DOMAIN、APP_ORIGIN
```

2. 启动应用与 PostgreSQL（配合已有 Nginx/反代）：

```bash
docker compose up -d --build
```

3. 如需同时启用 Caddy 自动申请 Let's Encrypt HTTPS 证书：

```bash
docker compose --profile https up -d --build
```

更多生产运维、反向代理配置与数据迁移细节请参考 [部署与备份指南](docs/maintenance/deployment.md)。

---

## 开发、测试与维护

```bash
# 类型检查
npm run typecheck

# 运行单元与接口集成测试（包含并发锁、幂等、权限、自助抽奖等）
npm test

# 构建前端产物
npm run build

# 运行 Playwright 浏览器端到端测试（需本机已安装 Chrome，使用隔离临时目录）
npm run test:e2e

# 运行隔离并发压力测试（模拟 20 并发、1000 名单、200 次抽奖与最后库存争抢）
npm run test:pressure

# 数据与附件联合快照备份 / 恢复
npm run backup
npm run restore
```

---

## 目录结构

```text
├── server/                 # Node.js + Express 服务端（业务域、数据库锁、安全、自助抽奖、Excel 处理）
├── shared/                 # 前后端共享类型与舞台/自助状态协议
├── web/                    # React 19 前端（管理后台、主持控制台、手机主持台、投屏大屏、自助抽奖端）
│   └── public/campaign/    # 通用主题视觉素材与音效资源（可自由替换定制）
├── scripts/                # 本地守护启动、隔离压测、备份与恢复脚本
├── tests/                  # 单元测试、API 集成测试与 Playwright E2E 测试
├── docs/
│   ├── screenshots/        # 界面预览截图
│   ├── maintenance/        # 架构说明、部署与备份文档
│   └── superpowers/specs/  # 核心业务与舞台演进设计文档
├── Dockerfile              # 生产镜像构建文件
├── compose.yaml            # Docker Compose 编排（App + PostgreSQL + 可选 Caddy）
└── Caddyfile               # 自动 HTTPS 反向代理配置
```

---

## 相关文档

- [系统架构与维护说明](docs/maintenance/architecture.md)
- [生产部署、HTTPS 与备份恢复指南](docs/maintenance/deployment.md)
- [核心活动抽奖系统设计稿](docs/superpowers/specs/2026-10-27-event-lottery-design.md)
- [V2 现场舞台与主持控制台设计稿](docs/superpowers/specs/2026-10-29-stage-v2-design.md)
- [用户自助抽奖与自助大屏设计稿](docs/superpowers/specs/2026-11-16-self-service-lottery-design.md)
- [年会主持模式与手机遥控设计稿](docs/superpowers/specs/2026-11-18-annual-meeting-stage-design.md)

---

## 开源协议

本项目基于 [MIT License](LICENSE) 开源，欢迎二次开发、定制视觉主题或提交 PR。
