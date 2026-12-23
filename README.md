# 작업대

선문대 학생들이 웹, 앱, 영상, 디자인을 올리는 포트폴리오 사이트입니다. 구경은 누구나, 게시는 학교 메일로 로그인한 학생만 할 수 있습니다.

## 켜기

Node.js 22.13 이상이 필요합니다. 따로 설치할 패키지는 없습니다.

```powershell
npm start
```

http://localhost:4173 을 엽니다. 메일 발송을 연결하기 전에는 로그인 코드가 서버를 켠 창에 표시됩니다.

- `npm test`: 로그인, 게시, 권한 확인
- `npm run remove-samples`: 예시 작품 10점과 예시 계정 모두 지우기

## 공개하기 전에

| 환경 변수 | 하는 일 |
| --- | --- |
| `RESEND_API_KEY`, `MAIL_FROM` | [Resend](https://resend.com)로 로그인 코드를 메일로 보냅니다. 없으면 서버 창에만 표시됩니다. |
| `HTTPS=1` | 로그인 쿠키를 https에서만 보냅니다. 공개 서버에서는 꼭 켜세요. |
| `TRUST_PROXY=1` | Nginx 같은 프록시 뒤에 둘 때 켭니다. |
| `ADMIN_EMAILS` | 쉼표로 구분한 메일. 이 계정은 모든 작품을 지울 수 있습니다. |
| `DATA_DIR` | 작품과 파일을 저장할 폴더. 기본값은 `data`. 이 폴더만 백업하면 됩니다. |
| `MAIL_DOMAIN`, `PORT` | 기본값은 `sunmoon.ac.kr`, `4173` |

파일을 디스크에 저장하므로 디스크가 유지되는 서버에 올려야 합니다. Vercel 같은 서버리스에는 맞지 않습니다.

## 라이선스

글꼴: Gasoek One, Wanted Sans (SIL OFL 1.1). 3D: three.js (MIT). 예시 작품은 이 사이트를 위해 직접 만들었습니다.
