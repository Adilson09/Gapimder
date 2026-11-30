# GAAPMinder site: files changed in this repository

The live site is the Lambda function `gaapminder-web` (stack `gaapminder-host`,
us-east-1). Its package is built from the previous release plus the files here.

- `handler.py`: Lambda entry point. Adds public routes `/beta`, `/beta.js`,
  `/factors?freq=` and `/industries?freq=` to the previous handler.
- `portal/beta.html`, `portal/beta.js`: the Beta Suite, rolling factor loadings
  after the WRDS Beta Suite methodology (Scholes-Williams, CAPM, Fama-French
  three and four factors; IVOL and TVOL). All computation runs in the browser.
- `portal/factors.py`: fetches Fama-French factors, momentum and the 10 industry
  portfolios from the Kenneth R. French Data Library on request, caches them in
  `/tmp` for a day. Nothing is redistributed.
- `portal/research.html`, `portal/home.html`: previous pages with a link to the
  suite added.
- `tests/beta.test.cjs`: pure-function checks for the engine. Run
  `node site/tests/beta.test.cjs`.

Release history:

- `releases/research-wrds3.zip`: deployed 2026-11-30 02:38 UTC (before this repo).
- `releases/research-beta1.zip`: `research-wrds3.zip` with the files above replaced. Deployed 2026-11-30 04:00 UTC by updating stack `gaapminder-host` (UPDATE_COMPLETE; function CodeSize 35,521,352 bytes equals the object). Live smoke test at 04:00 UTC: `/beta` 200, `/beta.js` 200, `/factors` monthly and daily 200, `/industries` weekly 200, invalid frequency 400, `/lab` still 401; a monthly four-factor run on the health portfolio completed in the browser with no console errors.

## Deploying `research-beta1.zip`

The package is already uploaded to `releases/research-beta1.zip` (35,521,352 bytes,
SHA-256 starting 0677fd6b). The stack template with the new key is
`site/gaapminder-host.yaml`. Deploy with the existing parameter values kept:

    aws cloudformation deploy --stack-name gaapminder-host \
      --template-file site/gaapminder-host.yaml --capabilities CAPABILITY_IAM \
      --region us-east-1 --profile default

Then confirm the function picked up the new code and the new routes answer:

    aws lambda get-function-configuration --function-name gaapminder-web \
      --query '{CodeSize:CodeSize,LastModified:LastModified}' --region us-east-1
    curl -s -o /dev/null -w '%{http_code}\n' https://wozyni6xe74czjyn5nb4fbqzsu0swkhg.lambda-url.us-east-1.on.aws/beta
    curl -s https://wozyni6xe74czjyn5nb4fbqzsu0swkhg.lambda-url.us-east-1.on.aws/factors?freq=monthly | head -c 200
