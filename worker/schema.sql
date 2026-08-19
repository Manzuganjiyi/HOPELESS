-- schema.sql — PRD v1.1 §5 数据模型（D1），字段名/主键/约束逐条对照
CREATE TABLE IF NOT EXISTS users (
  email TEXT PRIMARY KEY,             -- PRD：email 主键，去重依据
  token TEXT UNIQUE NOT NULL,         -- PRD：不可猜，crypto.randomBytes
  confirmed INTEGER DEFAULT 0,        -- PRD：双 opt-in 确认标记
  registered_at INTEGER NOT NULL,     -- 登记时间戳 ms
  wish TEXT,                          -- 愿望文本（许愿后写入）
  burn_count INTEGER,                 -- 点燃符纸数 0-3
  wish_at INTEGER,                    -- 许愿时间戳 ms
  card_id TEXT,                       -- 匹配到的人物卡 id（wish 时确定性写入，cron 取用）
  sent_stages TEXT NOT NULL DEFAULT '{"entry":0,"fate1":0,"fate2":0,"fate3":0,"fate4":0,"fate5":0,"fate6":0,"fate7":0}'
                                     -- PRD：发信成功后才标记（R6 先发后标）
);
CREATE TABLE IF NOT EXISTS smtp_accounts (
  id TEXT PRIMARY KEY,                -- 如 pleshose@163.com
  user TEXT NOT NULL,                 -- SMTP 账号名
  pass TEXT NOT NULL,                 -- 授权码（由环境变量注入，此处运行时从 env 读取）
  daily_limit INTEGER NOT NULL DEFAULT 45,
  daily_count INTEGER NOT NULL DEFAULT 0,
  healthy INTEGER NOT NULL DEFAULT 1,
  last_reset TEXT                     -- 当日计数重置日期 YYYY-MM-DD
);

-- 隐藏层配对进度（E2b 跨玩家半页/末字交换通道）：后端只存 opaque 字段 + 按互补「学」匹配，
-- 不把真相引擎分叉进服务端（R9 零分叉）。gift_two 由客户端按其自身真相卡算好再上传。
CREATE TABLE IF NOT EXISTS truth_progress (
  token TEXT PRIMARY KEY,             -- 与 users.token 同键
  study TEXT NOT NULL,                -- 戒 / 定 / 慧（毒→学 推导）
  half_page TEXT,                     -- 玩家持的朱砂半页数（名姓代号里一半）
  gift_two TEXT,                      -- 赠同伴的两末字（客户端按自身真相卡算好，opaque）
  paired_token TEXT,                  -- 配对同伴 token；NULL=未配对
  paired_at INTEGER,
  updated_at INTEGER NOT NULL
);
