-- 닉네임·비밀번호·기록 내용은 서버에 오지 않는다. id 는 닉네임의 해시, data 는 기기에서 암호화한 덩어리.
CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, token TEXT NOT NULL, rev INTEGER NOT NULL, data TEXT NOT NULL, updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS tries (key TEXT NOT NULL, slot INTEGER NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (key, slot));
