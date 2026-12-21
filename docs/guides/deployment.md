# 部署指南

[独立运行与镜像验证](../releases/v0.17.0.md)。预发布集群操作由人工触发。以下保留可选的集群部署路径。

> RiskAgent-FrontEnd 可选双应用 K8s 部署路径. 前端和 BackEnd 后端分别部署, 通过同一个 Ingress 对外暴露.

## 架构总览

```mermaid
graph TB
    U[用户浏览器] --> I[Ingress]
    I -->|/| F[FrontEnd Deployment]
    I -->|/api| B[BackEnd Deployment]
    B --> M[(MySQL)]
    B --> R[(Redis)]
```

## 部署原则

- FrontEnd 与 BackEnd 保持独立镜像
- FrontEnd 与 BackEnd 保持独立 Deployment 和 Service
- 外部访问统一通过 Ingress（k3s 生产采用 Traefik Ingress + Nginx Bearer 代理）
- 前端通过 `/api/stream` SSE 实时推送与 REST 轮询兜底结合，TaskGraph DAG 已接入 React Flow（`@xyflow/react`）
- 本地先完成联调, 再推进云端 K8s

## 本地联调

### 后端启动

```bash
cd /Users/zhengchuan/Documents/TECH/Repo/RiskAgent/RiskAgent-BackEnd
cp .env.example .env
docker compose up -d
curl http://localhost:8000/health
```

### 前端启动

```bash
cd /Users/zhengchuan/Documents/TECH/Repo/RiskAgent/RiskAgent-FrontEnd
npm install
npm run dev
```

### 本地联调约束

- 前端默认运行在 `http://localhost:5173`
- 后端默认运行在 `http://localhost:8000`
- 前端通过 Vite proxy 将 `/api/*` 转发到后端
- `VITE_API_BASE_URL` 开发环境保持为空

## 云端准备

### 集群与工具

- Kubernetes 集群已可访问
- 本地已安装 `kubectl`
- 本地已安装 Helm 3
- 已有可推送镜像的镜像仓库
- 已准备后端运行所需环境变量和 Secret

### 前端镜像要求

前端需要独立镜像, 推荐使用两阶段构建:

```dockerfile
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:1.27-alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY deploy/nginx/default.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
```

### 前端 nginx 配置要求

```nginx
server {
  listen 80;
  server_name _;
  root /usr/share/nginx/html;
  index index.html;

  location / {
    try_files $uri $uri/ /index.html;
  }
}
```

## 镜像构建与推送

### 构建前端镜像

```bash
cd /Users/zhengchuan/Documents/TECH/Repo/RiskAgent/RiskAgent-FrontEnd
docker build -t <registry>/riskagent-frontend:<tag> .
docker push <registry>/riskagent-frontend:<tag>
```

### 构建后端镜像

```bash
cd /Users/zhengchuan/Documents/TECH/Repo/RiskAgent/RiskAgent-BackEnd
docker build -t <registry>/riskagent-backend:<tag> -f Dockerfile .
docker push <registry>/riskagent-backend:<tag>
```

## 后端部署

后端继续复用 BackEnd 已有 Helm Chart.

```bash
cd /Users/zhengchuan/Documents/TECH/Repo/RiskAgent/RiskAgent-BackEnd
helm upgrade --install riskagent deploy/k8s/ \
  -f deploy/k8s/values-prod.yaml \
  --set image.repository=<registry>/riskagent-backend \
  --set image.tag=<tag> \
  -n riskagent --create-namespace
```

## 前端部署

### FrontEnd Deployment

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: riskagent-frontend
  namespace: riskagent
spec:
  replicas: 1
  selector:
    matchLabels:
      app: riskagent-frontend
  template:
    metadata:
      labels:
        app: riskagent-frontend
    spec:
      containers:
        - name: frontend
          image: <registry>/riskagent-frontend:<tag>
          ports:
            - containerPort: 80
          resources:
            requests:
              cpu: 100m
              memory: 128Mi
            limits:
              cpu: 500m
              memory: 256Mi
```

### FrontEnd Service

```yaml
apiVersion: v1
kind: Service
metadata:
  name: riskagent-frontend
  namespace: riskagent
spec:
  selector:
    app: riskagent-frontend
  ports:
    - port: 80
      targetPort: 80
```

### Ingress

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: riskagent
  namespace: riskagent
spec:
  ingressClassName: nginx
  rules:
    - host: <your-domain-or-ip>
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: riskagent-frontend
                port:
                  number: 80
          - path: /api
            pathType: Prefix
            backend:
              service:
                name: mcp-server
                port:
                  number: 8000
          - path: /health
            pathType: Prefix
            backend:
              service:
                name: mcp-server
                port:
                  number: 8000
```

### 应用前端清单

```bash
kubectl apply -f deploy/k8s/frontend-deployment.yaml
kubectl apply -f deploy/k8s/frontend-service.yaml
kubectl apply -f deploy/k8s/ingress.yaml
```

## 验证步骤

### 基础健康检查

```bash
kubectl get pods -n riskagent
kubectl get svc -n riskagent
kubectl get ingress -n riskagent
```

### 接口验证

```bash
curl http://<your-domain-or-ip>/health
curl http://<your-domain-or-ip>/api/agents
```

### 页面验证

1. 打开 `http://<your-domain-or-ip>/`
2. 输入一条任务描述
3. 提交任务
4. 观察任务状态从 `pending` 变为 `in_progress` 再变为 `completed` 或 `failed`
5. 确认智能体状态列表和最终结果区域有更新

## 发布更新

### 更新前端

```bash
docker build -t <registry>/riskagent-frontend:<new-tag> .
docker push <registry>/riskagent-frontend:<new-tag>
kubectl set image deployment/riskagent-frontend \
  frontend=<registry>/riskagent-frontend:<new-tag> \
  -n riskagent
```

### 更新后端

```bash
helm upgrade --install riskagent deploy/k8s/ \
  -f deploy/k8s/values-prod.yaml \
  --set image.repository=<registry>/riskagent-backend \
  --set image.tag=<new-tag> \
  -n riskagent
```

## 当前已落地物料与 k3s 实况（2026-12-06 更新）

- **Helm Chart 与 Nginx 配置已落盘（commit `bb53976`）**：
  - Chart 路径：`deploy/helm/riskagent-frontend/`（含 `values.yaml`、`values-k3s.yaml`、`values-local-e2e.yaml`、`values-staging.yaml` 与 `templates/{deployment,service,ingress}.yaml`）。
  - Nginx 模板与启动脚本：`deploy/nginx/default.conf`（为 `location = /api/stream` 启用 `proxy_buffering off`、`proxy_read_timeout 3600s`，为 `/api/*` 注入 `${RISKAGENT_API_HEADER}`）与 `deploy/nginx/entrypoint.sh`（从 `RISKAGENT_API_TOKEN` Secret 注入 Bearer 头）。
  - CI 镜像推送：`.github/workflows/frontend-ci.yml` 在 `quality` 通过后构建推送 `ghcr.io/zheng-chuan/riskagent-frontend`。
- **k3s 生产部署实况（`volc-ecs`，`risk-agent` namespace）**：
  - 因 ECS 节点直连 `ghcr.io` CDN 限速约 17.9 KB/s（`ghcr.m.daocloud.io` 返回 403），实际在 ECS 本机构建同款 `linux/amd64` `Dockerfile` 并导入 `k3s containerd`（配合 `values-k3s.yaml` 的 `image.pullPolicy: IfNotPresent`）。
  - 通过 Traefik Ingress（`risk-agent-ratelimit` + `risk-agent-basicauth` `removeHeader: true`）+ FrontEnd Nginx Bearer 代理，实测 `GET /`、`GET /api/agents`、`POST /api/tasks`、`GET /api/stream` 返回 HTTP 200。
- **当前已知未覆盖项**：
  - Playwright E2E（`tests/e2e/workspace.real.spec.ts`）尚未针对在线 `k3s` 集群运行。
  - 上文静态 YAML 示例保留为早期参考；实际部署请使用 `deploy/helm/riskagent-frontend/values-k3s.yaml`。

## 后续升级路径

1. 补充针对在线 `k3s` 环境的 Playwright E2E 自动化回归
2. 完成 `chat-store`/`canvas-store` 与 XState 状态机向 `WorkspacePage` 的完整迁移
3. 升级到域名 + HTTPS 证书自动化管理
4. 接入监控和灰度发布

## 相关文档

- [环境搭建指南](setup.md)
- [REST BFF 接口契约](../architecture/rest-bff-contract.md)
- [ADR-0004: 双应用仓库与 K8s 部署决策](../decisions/0004-dual-app-repo-and-k8s-deployment.md)
