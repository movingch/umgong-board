# 송년 카운트다운

온라인에서 함께 채팅하고, 진행자가 트는 영상을 같이 보고, 새해를 함께 세는 웹앱입니다. 생각보드와는 별도의 Vercel 프로젝트(Root Directory: `newyear`)와 별도의 Supabase 프로젝트를 씁니다.

- `/` 참여 화면, `/host` 운영자 화면(비밀번호 필요)
- `public/` 화면, `api/` 서버 함수, `db/schema.sql` 데이터베이스
- 모든 화면은 `/api/feed`를 약 1.5초마다 읽습니다. 응답은 CDN에 1초 캐시됩니다.
- 카운트다운은 서버 시각으로 맞추며, 시작을 누르면 5초 뒤 모든 화면에서 동시에 시작합니다.
- 5, 4, 3, 2, 1에는 쿵 소리(`public/media/count-hit.mp3`), 0에는 함성(`public/media/count-cheer.mp3`)이 나옵니다. 같은 이름의 파일로 바꾸면 소리가 바뀝니다.
- 대기 화면이 떠 있는 동안에는 `public/media/wait-loop.mp3`가 되풀이됩니다. 순서가 시작되면 멈추고, 카운트다운이나 그 앞에 나올 영상 직전에는 잦아듭니다. 곡을 바꾸면 `public/app.js`의 `REST.dur`도 새 길이로 고칩니다.
- 운영자 화면의 "카운트다운 앞 간격"을 정하면 앞 순서의 길이를 더해 0시에서 거꾸로 셈한 시작 시각이 나옵니다. 순서를 넣고 빼면 다시 셈합니다. '자동 시작'을 켜 두면 그 시각에 저절로 시작합니다(`ny.fire`와 `run.js`의 `fired`). 끄면 운영자가 전체 플레이를 누릅니다.
- 운영자 비밀번호는 저장소에 없습니다. 바꾸려면 Supabase SQL Editor에서 실행합니다.

```sql
insert into ny.config (pass_hash) values (extensions.crypt('새 비밀번호', extensions.gen_salt('bf', 6)))
on conflict (id) do update set pass_hash = excluded.pass_hash;
```
