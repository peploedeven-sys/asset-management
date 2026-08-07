const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 8080;
const DB_PATH = path.join(__dirname, 'data', 'db.json');
const PUBLIC_DIR = path.join(__dirname, 'public');

[PUBLIC_DIR, path.dirname(DB_PATH)].forEach(d => { if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true }); });

function loadDB() {
    if (fs.existsSync(DB_PATH)) return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
    return { users: [{ id: 1, username: 'admin', password: 'admin123', role: 'admin' }], phones: [], computers: [], marketingAccounts: [], telemarketingPhones: [], transfers: [], onboardings: [], inventory: [], logs: [], nextId: { phones: 1, computers: 1, marketingAccounts: 1, telemarketingPhones: 1, transfers: 1, onboardings: 1, inventory: 1, logs: 1 } };
}

function saveDB(db) { fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2)); }

let db = loadDB();
const now = () => new Date().toLocaleString('zh-CN');

const MIME = { '.html': 'text/html;charset=utf-8', '.css': 'text/css;charset=utf-8', '.js': 'application/javascript;charset=utf-8', '.json': 'application/json;charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

function sendJSON(res, data, status = 200) {
    res.writeHead(status, { 'Content-Type': 'application/json;charset=utf-8' });
    res.end(JSON.stringify(data));
}

function getBody(req) {
    return new Promise((resolve, reject) => {
        let body = '';
        req.on('data', c => { body += c; if (body.length > 1e6) req.destroy(); });
        req.on('end', () => { try { resolve(body ? JSON.parse(body) : {}); } catch (e) { reject(e); } });
        req.on('error', reject);
    });
}

const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const pathname = url.pathname;
    const method = req.method;
    const q = url.searchParams;

    if (pathname.startsWith('/api/')) {
        try {
            // 手机列表
            if (pathname === '/api/phones' && method === 'GET') {
                let items = db.phones;
                const dept = q.get('department');
                const status = q.get('status');
                const keyword = q.get('keyword');
                if (dept) items = items.filter(p => p.department === dept);
                if (status) items = items.filter(p => p.status === status);
                if (keyword) {
                    const kw = keyword.toLowerCase();
                    items = items.filter(p => Object.values(p).some(v => String(v).toLowerCase().includes(kw)));
                }
                return sendJSON(res, items);
            }

            // 新增手机
            if (pathname === '/api/phones' && method === 'POST') {
                const b = await getBody(req);
                if (db.phones.find(p => p.asset_no === b.asset_no)) return sendJSON(res, { success: false, message: '编号已存在' }, 400);
                const item = { id: db.nextId.phones++, ...b, created_at: now(), updated_at: now() };
                db.phones.push(item);
                db.logs.push({ id: db.nextId.logs++, phone_id: item.id, action: '新增', operator: b.operator || '管理员', operate_time: now(), remark: '' });
                saveDB(db);
                return sendJSON(res, { success: true });
            }

            // 批量新增手机
            if (pathname === '/api/phones/batch' && method === 'POST') {
                const b = await getBody(req);
                const items = b.items || [];
                let added = 0, skipped = 0;
                for (const item of items) {
                    if (!item.asset_no || db.phones.find(p => p.asset_no === item.asset_no)) {
                        skipped++;
                        continue;
                    }
                    const phone = { id: db.nextId.phones++, ...item, created_at: now(), updated_at: now() };
                    db.phones.push(phone);
                    db.logs.push({ id: db.nextId.logs++, phone_id: phone.id, action: '批量新增', operator: b.operator || '管理员', operate_time: now(), remark: '' });
                    added++;
                }
                saveDB(db);
                return sendJSON(res, { success: true, added, skipped });
            }

            // 更新手机
            if (pathname.match(/^\/api\/phones\/\d+$/) && method === 'PUT') {
                const id = parseInt(pathname.split('/')[3]);
                const b = await getBody(req);
                const item = db.phones.find(p => p.id === id);
                if (!item) return sendJSON(res, { success: false, message: '不存在' }, 404);
                Object.assign(item, b, { updated_at: now() });
                db.logs.push({ id: db.nextId.logs++, phone_id: id, action: '编辑', operator: b.operator || '管理员', operate_time: now(), remark: '' });
                saveDB(db);
                return sendJSON(res, { success: true });
            }

            // 删除手机
            if (pathname.match(/^\/api\/phones\/\d+$/) && method === 'DELETE') {
                const id = parseInt(pathname.split('/')[3]);
                db.phones = db.phones.filter(p => p.id !== id);
                db.logs.push({ id: db.nextId.logs++, phone_id: id, action: '删除', operator: '管理员', operate_time: now(), remark: '' });
                saveDB(db);
                return sendJSON(res, { success: true });
            }

            // 变更使用人
            if (pathname.match(/^\/api\/phones\/\d+\/transfer$/) && method === 'POST') {
                const id = parseInt(pathname.split('/')[3]);
                const b = await getBody(req);
                const item = db.phones.find(p => p.id === id);
                if (!item) return sendJSON(res, { success: false, message: '不存在' }, 404);
                const oldUser = item.user;
                item.user = b.user;
                item.department = b.department || item.department;
                item.group = b.group || item.group;
                item.status = b.status || item.status;
                item.updated_at = now();
                db.logs.push({ id: db.nextId.logs++, phone_id: id, action: '变更使用人', from_user: oldUser, to_user: b.user, operator: b.operator || '管理员', operate_time: now(), remark: b.remark || '' });
                saveDB(db);
                return sendJSON(res, { success: true });
            }

            // 电脑列表
            if (pathname === '/api/computers' && method === 'GET') {
                let items = db.computers;
                const dept = q.get('department');
                const keyword = q.get('keyword');
                if (dept) items = items.filter(p => p.department === dept);
                if (keyword) {
                    const kw = keyword.toLowerCase();
                    items = items.filter(p => Object.values(p).some(v => String(v).toLowerCase().includes(kw)));
                }
                return sendJSON(res, items);
            }

            // 新增电脑
            if (pathname === '/api/computers' && method === 'POST') {
                const b = await getBody(req);
                if (db.computers.find(p => p.asset_no === b.asset_no)) return sendJSON(res, { success: false, message: '编号已存在' }, 400);
                const item = { id: db.nextId.computers++, ...b, created_at: now(), updated_at: now() };
                db.computers.push(item);
                saveDB(db);
                return sendJSON(res, { success: true });
            }

            // 批量新增电脑
            if (pathname === '/api/computers/batch' && method === 'POST') {
                const b = await getBody(req);
                const items = b.items || [];
                let added = 0, skipped = 0;
                for (const item of items) {
                    if (!item.asset_no || db.computers.find(p => p.asset_no === item.asset_no)) { skipped++; continue; }
                    db.computers.push({ id: db.nextId.computers++, ...item, created_at: now(), updated_at: now() });
                    added++;
                }
                saveDB(db);
                return sendJSON(res, { success: true, added, skipped });
            }

            // 更新电脑
            if (pathname.match(/^\/api\/computers\/\d+$/) && method === 'PUT') {
                const id = parseInt(pathname.split('/')[3]);
                const b = await getBody(req);
                const item = db.computers.find(p => p.id === id);
                if (!item) return sendJSON(res, { success: false, message: '不存在' }, 404);
                Object.assign(item, b, { updated_at: now() });
                saveDB(db);
                return sendJSON(res, { success: true });
            }

            // 删除电脑
            if (pathname.match(/^\/api\/computers\/\d+$/) && method === 'DELETE') {
                const id = parseInt(pathname.split('/')[3]);
                db.computers = db.computers.filter(p => p.id !== id);
                saveDB(db);
                return sendJSON(res, { success: true });
            }

            // 账号列表
            if (pathname === '/api/accounts' && method === 'GET') {
                let items = db.accounts;
                const type = q.get('type');
                const keyword = q.get('keyword');
                if (type) items = items.filter(p => p.account_type === type);
                if (keyword) {
                    const kw = keyword.toLowerCase();
                    items = items.filter(p => Object.values(p).some(v => String(v).toLowerCase().includes(kw)));
                }
                return sendJSON(res, items);
            }

            // 新增账号
            if (pathname === '/api/accounts' && method === 'POST') {
                const b = await getBody(req);
                const item = { id: db.nextId.accounts++, ...b };
                db.accounts.push(item);
                saveDB(db);
                return sendJSON(res, { success: true });
            }

            // 批量新增账号
            if (pathname === '/api/accounts/batch' && method === 'POST') {
                const b = await getBody(req);
                const items = b.items || [];
                let added = 0, skipped = 0;
                for (const item of items) {
                    if (!item.asset_no && !item.name) { skipped++; continue; }
                    db.accounts.push({ id: db.nextId.accounts++, ...item });
                    added++;
                }
                saveDB(db);
                return sendJSON(res, { success: true, added, skipped });
            }

            // 更新账号
            if (pathname.match(/^\/api\/accounts\/\d+$/) && method === 'PUT') {
                const id = parseInt(pathname.split('/')[3]);
                const b = await getBody(req);
                const item = db.accounts.find(p => p.id === id);
                if (!item) return sendJSON(res, { success: false, message: '不存在' }, 404);
                Object.assign(item, b);
                saveDB(db);
                return sendJSON(res, { success: true });
            }

            // 删除账号
            if (pathname.match(/^\/api\/accounts\/\d+$/) && method === 'DELETE') {
                const id = parseInt(pathname.split('/')[3]);
                db.accounts = db.accounts.filter(p => p.id !== id);
                saveDB(db);
                return sendJSON(res, { success: true });
            }

            // ==================== 营销账号资产表 ====================
            if (pathname === '/api/marketing-accounts' && method === 'GET') {
                let items = db.marketingAccounts;
                const keyword = q.get('keyword');
                if (keyword) { const kw = keyword.toLowerCase(); items = items.filter(p => Object.values(p).some(v => String(v).toLowerCase().includes(kw))); }
                return sendJSON(res, items);
            }
            if (pathname === '/api/marketing-accounts' && method === 'POST') {
                const b = await getBody(req);
                if (db.marketingAccounts.find(p => p.name === b.name)) return sendJSON(res, { success: false, message: '名称已存在' }, 400);
                db.marketingAccounts.push({ id: db.nextId.marketingAccounts++, ...b });
                saveDB(db); return sendJSON(res, { success: true });
            }
            if (pathname === '/api/marketing-accounts/batch' && method === 'POST') {
                const b = await getBody(req);
                let added = 0, skipped = 0;
                for (const item of (b.items || [])) {
                    if (!item.name || db.marketingAccounts.find(p => p.name === item.name)) { skipped++; continue; }
                    db.marketingAccounts.push({ id: db.nextId.marketingAccounts++, ...item }); added++;
                }
                saveDB(db); return sendJSON(res, { success: true, added, skipped });
            }
            if (pathname.match(/^\/api\/marketing-accounts\/\d+$/) && method === 'PUT') {
                const id = parseInt(pathname.split('/')[3]); const b = await getBody(req);
                const item = db.marketingAccounts.find(p => p.id === id);
                if (!item) return sendJSON(res, { success: false, message: '不存在' }, 404);
                Object.assign(item, b); saveDB(db); return sendJSON(res, { success: true });
            }
            if (pathname.match(/^\/api\/marketing-accounts\/\d+$/) && method === 'DELETE') {
                const id = parseInt(pathname.split('/')[3]);
                db.marketingAccounts = db.marketingAccounts.filter(p => p.id !== id); saveDB(db);
                return sendJSON(res, { success: true });
            }

            // ==================== 电销手机卡资产表 ====================
            if (pathname === '/api/telemarketing-phones' && method === 'GET') {
                let items = db.telemarketingPhones;
                const keyword = q.get('keyword');
                if (keyword) { const kw = keyword.toLowerCase(); items = items.filter(p => Object.values(p).some(v => String(v).toLowerCase().includes(kw))); }
                return sendJSON(res, items);
            }
            if (pathname === '/api/telemarketing-phones' && method === 'POST') {
                const b = await getBody(req);
                if (db.telemarketingPhones.find(p => p.asset_no === b.asset_no)) return sendJSON(res, { success: false, message: '编号已存在' }, 400);
                db.telemarketingPhones.push({ id: db.nextId.telemarketingPhones++, ...b });
                saveDB(db); return sendJSON(res, { success: true });
            }
            if (pathname === '/api/telemarketing-phones/batch' && method === 'POST') {
                const b = await getBody(req);
                let added = 0, skipped = 0;
                for (const item of (b.items || [])) {
                    if (!item.asset_no || db.telemarketingPhones.find(p => p.asset_no === item.asset_no)) { skipped++; continue; }
                    db.telemarketingPhones.push({ id: db.nextId.telemarketingPhones++, ...item }); added++;
                }
                saveDB(db); return sendJSON(res, { success: true, added, skipped });
            }
            if (pathname.match(/^\/api\/telemarketing-phones\/\d+$/) && method === 'PUT') {
                const id = parseInt(pathname.split('/')[3]); const b = await getBody(req);
                const item = db.telemarketingPhones.find(p => p.id === id);
                if (!item) return sendJSON(res, { success: false, message: '不存在' }, 404);
                Object.assign(item, b); saveDB(db); return sendJSON(res, { success: true });
            }
            if (pathname.match(/^\/api\/telemarketing-phones\/\d+$/) && method === 'DELETE') {
                const id = parseInt(pathname.split('/')[3]);
                db.telemarketingPhones = db.telemarketingPhones.filter(p => p.id !== id); saveDB(db);
                return sendJSON(res, { success: true });
            }

            // 转移记录
            if (pathname === '/api/transfers' && method === 'GET') {
                return sendJSON(res, db.transfers);
            }

            // 入职回收
            if (pathname === '/api/onboardings' && method === 'GET') {
                return sendJSON(res, db.onboardings);
            }

            // 库存备用
            if (pathname === '/api/inventory' && method === 'GET') {
                let items = db.inventory;
                const keyword = q.get('keyword');
                if (keyword) {
                    const kw = keyword.toLowerCase();
                    items = items.filter(p => Object.values(p).some(v => String(v).toLowerCase().includes(kw)));
                }
                return sendJSON(res, items);
            }

            // 新增库存
            if (pathname === '/api/inventory' && method === 'POST') {
                const b = await getBody(req);
                const item = { id: db.nextId.inventory++, ...b };
                db.inventory.push(item);
                saveDB(db);
                return sendJSON(res, { success: true });
            }

            // 批量新增库存
            if (pathname === '/api/inventory/batch' && method === 'POST') {
                const b = await getBody(req);
                const items = b.items || [];
                let added = 0, skipped = 0;
                for (const item of items) {
                    if (!item.asset_no || db.inventory.find(p => p.asset_no === item.asset_no)) { skipped++; continue; }
                    db.inventory.push({ id: db.nextId.inventory++, ...item });
                    added++;
                }
                saveDB(db);
                return sendJSON(res, { success: true, added, skipped });
            }

            // 更新库存
            if (pathname.match(/^\/api\/inventory\/\d+$/) && method === 'PUT') {
                const id = parseInt(pathname.split('/')[3]);
                const b = await getBody(req);
                const item = db.inventory.find(p => p.id === id);
                if (!item) return sendJSON(res, { success: false, message: '不存在' }, 404);
                Object.assign(item, b);
                saveDB(db);
                return sendJSON(res, { success: true });
            }

            // 删除库存
            if (pathname.match(/^\/api\/inventory\/\d+$/) && method === 'DELETE') {
                const id = parseInt(pathname.split('/')[3]);
                db.inventory = db.inventory.filter(p => p.id !== id);
                saveDB(db);
                return sendJSON(res, { success: true });
            }

            // 操作日志
            if (pathname === '/api/logs' && method === 'GET') {
                return sendJSON(res, db.logs.sort((a, b) => b.id - a.id));
            }

            // 统计数据
            if (pathname === '/api/stats' && method === 'GET') {
                const stats = {};
                stats.totalPhones = db.phones.length;
                stats.totalComputers = db.computers.length;
                stats.totalMarketingAccounts = db.marketingAccounts.length;
                stats.totalTelemarketingPhones = db.telemarketingPhones.length;
                stats.totalInventory = db.inventory.length;
                stats.normalPhones = db.phones.filter(p => p.status === '正常').length;
                stats.abnormalPhones = db.phones.filter(p => p.status !== '正常' && p.status !== '').length;
                
                const deptDist = {};
                db.phones.forEach(p => { deptDist[p.department] = (deptDist[p.department] || 0) + 1; });
                stats.deptDist = Object.entries(deptDist).map(([k, v]) => ({ name: k, value: v })).sort((a, b) => b.value - a.value);
                
                const validStatuses = ['正常', '缺卡', '无法联网', '无法开机', '屏幕坏', '无法接通', '无信号', '其他'];
                const statusDist = {};
                db.phones.forEach(p => { if (p.status && validStatuses.includes(p.status)) statusDist[p.status] = (statusDist[p.status] || 0) + 1; });
                stats.statusDist = Object.entries(statusDist).map(([k, v]) => ({ name: k, value: v })).sort((a, b) => b.value - a.value);
                
                const modelDist = {};
                db.phones.forEach(p => { if (p.model) modelDist[p.model] = (modelDist[p.model] || 0) + 1; });
                stats.modelDist = Object.entries(modelDist).map(([k, v]) => ({ name: k, value: v })).sort((a, b) => b.value - a.value).slice(0, 15);
                
                const groupDist = {};
                db.phones.forEach(p => { if (p.group) groupDist[p.group] = (groupDist[p.group] || 0) + 1; });
                stats.groupDist = Object.entries(groupDist).map(([k, v]) => ({ name: k, value: v })).sort((a, b) => b.value - a.value);
                
                return sendJSON(res, stats);
            }

            return sendJSON(res, { error: 'Not Found' }, 404);
        } catch (e) {
            console.error(e);
            return sendJSON(res, { error: e.message }, 500);
        }
    }

    let filePath = pathname === '/' ? '/index.html' : pathname;
    filePath = path.join(PUBLIC_DIR, filePath);
    fs.readFile(filePath, (err, data) => {
        if (err) { res.writeHead(404, { 'Content-Type': 'text/html;charset=utf-8' }); res.end('<h1>404</h1>'); }
        else { const ext = path.extname(filePath); res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' }); res.end(data); }
    });
});

server.listen(PORT, '0.0.0.0', () => {
    console.log(`手机资产管理系统已启动: http://localhost:${PORT}`);
});
