# WOD Timer (WeChat Mini Program)

WOD Timer is a lightweight interval timer for workout sessions in WeChat Mini Program format.
It supports configurable rounds, work/rest duration, an optional "skip last rest" rule, and a focused timer experience with haptic feedback.

## Features

- Custom workout setup (rounds, work time, rest time)
- Optional skip of the final rest phase
- 3-2-1 countdown before the session starts
- Circular progress timer with live phase updates
- Last-seconds visual warning
- Session summary page (total time, work time, rest time, rounds)

## Project Structure

```text
.
├── miniprogram/
│   ├── pages/
│   │   ├── setup/    # Workout configuration page
│   │   ├── timer/    # Running timer page
│   │   └── summary/  # Result summary page
│   ├── utils/        # Timer/session/time/haptics helpers
│   ├── app.js
│   ├── app.json
│   └── app.wxss
├── cloudfunctions/
│   └── quickstartFunctions/  # Optional cloud demo from template
└── project.config.json
```

## Getting Started

### Prerequisites

- [WeChat DevTools](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)
- A valid WeChat Mini Program AppID (or test account in DevTools)

### Configure AppID

1. Create env file:

```bash
cp miniprogram/.env.example miniprogram/.env
```

2. Fill `WECHAT_APP_ID` in `miniprogram/.env`.
3. Sync to local `project.config.json`:

```bash
node scripts/sync-appid.js
```

### Run Locally

1. Open WeChat DevTools.
2. Import this project folder.
3. Keep `project.config.json` synced from `.env` via `node scripts/sync-appid.js` before opening in DevTools.
4. Build/preview in DevTools.
5. The app starts from `pages/setup/index`.

## Notes

- Core timer logic is local (`miniprogram/utils/*`) and does not require cloud services.
- `cloudfunctions/quickstartFunctions` is inherited from the quickstart template and is not required for basic timer usage.

## License

No license file is currently included in this repository.
