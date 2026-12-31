# 송년 카운트다운

온라인에서 함께 채팅하고, 진행자가 트는 영상을 같이 보고, 새해를 함께 세는 웹앱입니다. 생각보드와는 별도의 Vercel 프로젝트(Root Directory: `newyear`)와 별도의 Supabase 프로젝트를 씁니다.

- `/` 참여 화면, `/host` 운영자 화면(비밀번호 필요)
- `public/` 화면, `api/` 서버 함수, `db/schema.sql` 데이터베이스
- 모든 화면은 `/api/feed`를 약 1.5초마다 읽습니다. 응답은 CDN에 1초 캐시됩니다.
- 카운트다운은 서버 시각으로 맞추며, 시작을 누르면 5초 뒤 모든 화면에서 동시에 시작합니다.
- 운영자 비밀번호는 저장소에 없습니다. 바꾸려면 Supabase SQL Editor에서 실행합니다.

```sql
insert into ny.config (pass_hash) values (extensions.crypt('새 비밀번호', extensions.gen_salt('bf', 6)))
on conflict (id) do update set pass_hash = excluded.pass_hash;
```
