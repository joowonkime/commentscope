# 최종 발표본 사용 및 검증

개인 저장소의 `apps/commentmas`와 첫 화면 README는 팀이 12월 10일 올린 데모 소스와 같습니다. SBS 주 4.5일제 예시에는 수집한 댓글 1,217개에서 얻은 관점 5개와 대화·성찰 기록이 들어 있습니다. [발표 사이트](https://commentmas.vercel.app/) · [이 저장소의 앱](../apps/commentmas) · [팀 원본 커밋](https://github.com/angelaoh0619/Youtube-Comment-MAS/tree/3cef443436c5c137cdd5828c39773e2acc635f32)

새 영상을 분석하려면 첫 화면에서 YouTube URL을 붙여 넣고 **Analyze video**를 누릅니다. 바로 둘러보려면 **Explore example**로 완성된 SBS 예시를 엽니다. 같은 영상에 내 의견을 쓰고 직접 대화하려면 **Write your own view**를 누릅니다. [앱 실행과 예시 설치](../apps/commentmas/README.md#run-locally)

| 화면 | 직접 해볼 수 있는 일 | 편집 위치 |
| --- | --- | --- |
| Explore | 첫 의견을 쓰고 **Save & explore perspectives**를 선택합니다. **Similar to me**, **New considerations**, **Most liked**로 관점을 비교합니다. **Browse other opinions**에서 다섯 그룹 밖의 의견 287개도 볼 수 있습니다. | [관점 카드와 비교 화면](../apps/commentmas/frontend/src/components.tsx) |
| Converse | **New chat**에서 1:1 또는 그룹을 고릅니다. 모두에게 묻거나 한 관점을 지정합니다. **Resume discussion**으로 토론을 이어 가고 **Evidence**로 답변 근거를 확인합니다. | [대화 UI](../apps/commentmas/frontend/src/ChatView.tsx) · [Agent와 대화 처리](../apps/commentmas/perspective_agents.py) |
| Reflect | 현재 의견을 직접 적고 **Review what changed**를 누릅니다. **Stayed**, **Changed**, **Newly learned**, **Worth more thought**에서 분석을 읽고 **View this moment**로 해당 발언을 다시 열 수 있습니다. | [성찰 UI](../apps/commentmas/frontend/src/Reflect.tsx) · [성찰 API](../apps/commentmas/web_server.py) |

대화 기록과 성찰은 Firebase로 확인한 사용자 단위로 Firestore에 저장합니다. Vercel의 `/api`는 별도 Cloud Run 서비스로 연결됩니다. 이전 GCP VM의 웹 주소는 최종 사이트로 이동하며 해당 VM의 기존 Python API도 유지했습니다. [Vercel 라우팅](../apps/commentmas/frontend/vercel.json) · [Firebase 저장 코드](../apps/commentmas/firebase_backend.py) · [서버 배포 도구](../apps/commentmas/scripts/deploy_backend.py)

## 개인 저장소에서 최종 데모 실행 및 테스트

Python 3.12 이상 환경에서 다음 명령을 실행하면 새 폴더에 현재 커밋의 앱과 한·영 공개 예시가 설치됩니다. 팀 원본의 작성용 예시와 배포용 예시는 같은 대화를 다른 분석 식별자로 기록합니다. 준비 도구는 대화·출처·인용문을 포함한 나머지 내용이 전부 일치하는지, 한국어 번역이 그 예시에 속하는지 확인한 뒤 실행용 복사본의 식별자를 맞춥니다.

```bash
python presentation/prepare_portable_demo.py ../commentmas-demo
cd ../commentmas-demo
python -m pip install -r requirements.txt
python -m unittest discover -s tests
```

브라우저 검사는 실행용 복사본의 `frontend`에서 `npm ci`, `npx playwright install chrome`, `npm run test:e2e`, `npm run test:accounts` 순서로 실행합니다. 계정 테스트는 테스트용 Firebase 응답을 사용합니다. 웹 서버를 띄워 직접 사용하려면 로컬 실행 안내를 따릅니다. [앱 설치와 실행](../apps/commentmas/README.md#run-locally)

## 11월 24일 발표본 재현

다음 명령은 11월 24일 발표 스냅샷을 별도 폴더에 재현합니다. Python 3.12 이상과 Node.js 22.12 이상을 사용합니다. Windows에서는 설치 환경에 따라 `python` 대신 `py -3`를 사용할 수 있습니다.

```bash
git worktree add --detach ../commentmas-presentation-1124 6eb0035
cd ../commentmas-presentation-1124
npm --prefix apps/commentmas/frontend ci
python presentation/check_release.py build
npm --prefix apps/commentmas/frontend run preview:presentation
```

브라우저에서 **http://127.0.0.1:4173/** 를 엽니다. 이 모드는 GitHub 소스를 직접 빌드하고, 인증·대화·성찰에는 공개 사이트의 운영 API를 사용합니다. 실제 질문·성찰 생성을 실행하면 모델을 호출할 수 있습니다. 로컬 주소와 공개 사이트의 브라우저 저장소는 별개입니다.

빌드 명령은 공개 번들의 체크섬을 확인한 뒤 Firebase 브라우저 설정 네 값을 읽어 빌드 프로세스에만 전달합니다. 운영자의 같은 설정을 환경 변수로 주면 외부 조회를 생략합니다. 운영 비밀키·댓글 덤프·개인 대화는 Git에 포함하지 않습니다. 자체 API와 독립 데이터로 개발하거나 배포하는 절차는 [팀 개발 안내](../apps/commentmas/README.md)에 있습니다.

| 확인하고 싶은 것 | 위에서 만든 11월 24일 worktree 루트에서 실행 |
| --- | --- |
| 기존 로컬 빌드가 발표 당시 파일과 일치하는지 | `python presentation/check_release.py check-dist` |
| 현재 Vercel이 발표 당시 파일을 그대로 제공하는지 | `python presentation/check_release.py verify-live` |

2026년 11월 24일 팀의 소스 커밋 `4f151ee`에서 빌드한 88개 파일이 Vercel과 일치했습니다. 새 브라우저에서 초기 화면의 인증, 관점 5개와 댓글 1,217개를 확인했습니다. 이전 VM 웹 주소를 차단하고 읽기 요청만 허용한 재열람 검사에서는 두 관점의 토론, 근거 버튼 8개, 기존 성찰 글을 다시 열었습니다. 앞선 운영 리허설에서 그룹 방 생성(201), 질문·성찰 생성 요청(202), 성찰 저장(201)도 확인했습니다. [파일별 체크섬](manifest.json)

GitHub 병합과 운영 배포는 각자 추적할 수 있습니다. 팀의 배포 도구는 Vercel CLI와 Google Cloud 권한을 사용합니다. 이번 전환에서 운영 Vercel·Cloud Run 재배포를 실행한 기록은 없습니다. [클라이언트 배포 코드](../apps/commentmas/scripts/deploy_frontend.py)
