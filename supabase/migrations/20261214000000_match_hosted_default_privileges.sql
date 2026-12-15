-- 本機與 CI 的預設權限改成和正式專案一樣（正式專案關閉了「Automatically expose new tables」）
-- 正式專案：postgres 在 public 建立的資料表與 sequence，anon、authenticated、service_role 沒有讀寫權限
-- 本機預設會自動授權，漏寫 grant 時本機測得過、正式環境卻寫不進去（issue #19）
-- 套用到正式專案時不會改變任何權限

alter default privileges for role postgres in schema public
  revoke select, insert, update, delete on tables from anon, authenticated, service_role;

alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated, service_role;

-- 函式：PostgreSQL 的全域預設仍開放給 PUBLIC 執行（正式專案也一樣），這行只讓設定和正式專案一致；要限制誰能執行，在建立函式的 migration 明確 revoke
alter default privileges for role postgres in schema public
  revoke execute on functions from public, anon, authenticated, service_role;
