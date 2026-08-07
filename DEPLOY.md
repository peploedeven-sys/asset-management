# 🚀 部署到 Railway（免费、零运维）

## 第一步：注册 GitHub

1. 打开 https://github.com
2. 点击 Sign up 注册账号
3. 验证邮箱

## 第二步：创建仓库并上传代码

在 GitHub 上：
1. 点击右上角 **+** → **New repository**
2. 仓库名填：`asset-management`
3. 不要勾选 Add a README（因为你本地已有代码）
4. 点击 **Create repository**

创建后会看到一个页面，复制类似这样的命令：
```
https://github.com/你的用户名/asset-management.git
```

然后在电脑上打开 **Git Bash** 或 **PowerShell**，执行：

```bash
cd C:\Users\Administrator\Desktop\ai\asset-management
git init
git add .
git commit -m "初始提交"
git branch -M main
git remote add origin https://github.com/你的用户名/asset-management.git
git push -u origin main
```

如果提示输入用户名密码，输入 GitHub 的 Personal Access Token（在 GitHub Settings → Developer settings → Personal access tokens 生成）

## 第三步：Railway 部署

1. 打开 https://railway.app
2. 点击 **Login** → 选择 **GitHub** 登录
3. 点击 **New Project**
4. 选择 **Deploy from GitHub repo**
5. 找到 `asset-management` 并选择
6. Railway 会自动开始部署（约 1-2 分钟）

## 第四步：获取访问地址

1. 部署完成后，进入项目
2. 点击 **Settings** → **Networking**
3. 点击 **Generate Domain**
4. 会得到一个地址如：`https://asset-management-production.up.railway.app`
5. 把这个地址发给需要访问的人即可

## 常见问题

**Q: 数据会丢吗？**
A: Railway 免费版文件系统是临时的，重新部署会丢失数据。建议定期备份 `data/db.json`。

**Q: 如何备份数据？**
A: 在电脑定期运行：
```bash
cd C:\Users\Administrator\Desktop\ai\asset-management
git add .
git commit -m "数据备份"
git push
```

**Q: 需要绑定自己的域名吗？**
A: 不需要，Railway 自带的域名就能用。如需自定义域名可在 Settings → Domains 添加。
