# 안드로이드 앱(APK)

Capacitor로 웹 빌드(`dist`)를 앱 안에 담는다. 앱은 `https://localhost` 에서 돌아서 웹앱(github.io)과 저장소가 따로다.

## 만들기

필요: Node 24(Capacitor CLI), JDK 21, Android SDK(`platforms;android-37.0`, `build-tools;37.0.0`).

```sh
npm run build                                   # BASE_PATH 없이 (앱은 / 에서 돈다)
node scripts/unpack-art.mjs <그림 묶음 열쇠>      # dist/monster-art/arts.json — 앱 기본 그림. 열쇠는 저장소에 두지 않는다
npx cap sync android
cd android && echo "sdk.dir=$ANDROID_HOME" > local.properties && ./gradlew assembleRelease
zipalign -f -p 4 app/build/outputs/apk/release/app-release-unsigned.apk aligned.apk
apksigner sign --ks <release.jks> --ks-key-alias habitquest --out 66일퀘스트.apk aligned.apk
```

- 서명 키·APK는 저장소·릴리스·Actions 산출물에 올리지 않는다 (그림이 들어 있다). 보관 위치는 프로젝트 파일 `habit-quest-android/`.
- 업데이트할 때는 `android/app/build.gradle` 의 `versionCode` 를 올리고 같은 키로 서명한다.
- `android/app/src/main/assets/public` 은 gitignore (빌드할 때 `dist` 가 복사된다).

## 앱에서 다른 점

- 그림 설정이 비어 있으면 앱 안 `monster-art/arts.json` 을 넣는다 (`src/App.tsx`).
- 웹 푸시 알림, 백업 "내보내기"(파일 내려받기)는 앱에서 안 된다. 웹앱 기록은 웹에서 내보내기 → 앱 설정 > 습관 > 가져오기로 옮긴다.
