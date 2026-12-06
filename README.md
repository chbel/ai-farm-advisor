# AI Farm Advisor

AI-powered precision agriculture platform for Tunisian farmers (olives and tomatoes).
Microservices architecture: FastAPI services behind an API Gateway, PostgreSQL 16 + pgvector.

## Product tour

AI Farm Advisor gives small and medium farmers in Tunisia one place to plan the week on
their olive groves and tomato greenhouses: how much to irrigate, when to spray, which
disease or pest risks are coming, and what to do about a sick leaf. It works in French,
English and Tunisian Derja, on a phone or a computer. Every recommendation shows where it
comes from (FAO-56 calculations, live weather, or cited agronomy documents), so farmers
and technicians can check it before acting.

The screenshots below come from the running application with example data for a farm
near Sfax. More details are in [docs/screenshots](docs/screenshots/README.md).

### Sign in

<img src="docs/screenshots/01-login.png" alt="Sign in">

A simple entry point that states what the app does. Accounts are protected with hashed passwords and short-lived tokens, and the interface language can be chosen before signing in.

### Farm setup

<img src="docs/screenshots/02-new-farm.png" alt="Farm setup">

The farmer records each farm with its governorate and GPS position ("Use my location" fills it in on a phone). The position drives everything else: local weather, evapotranspiration and risk alerts are computed for that exact place.

### Fields and crops

<img src="docs/screenshots/03-new-crop.png" alt="Fields and crops">

Each field stores its soil texture and irrigation method, and each crop its variety, planting date, growth stage and number of trees or plants. These are the inputs the FAO-56 method needs to turn weather into litres of water per tree.

### Farm page and irrigation

<img src="docs/screenshots/04-farm-irrigation.png" alt="Farm page and irrigation">

One page per farm with its fields, crops, live weather and a farm journal (irrigation, treatments, harvests). "Calculate irrigation" applies the FAO-56 method (ET0 × crop coefficient, minus effective rain) and returns the weekly volume in m³ and litres per tree, with its assumptions stated.

### Dashboard

<img src="docs/screenshots/05-dashboard.png" alt="Dashboard">

The daily starting point: current weather, water to apply this week, number of actions and expected rain, followed by the weekly plan and the 7-day forecast. A farmer sees what matters today in a few seconds, without reading charts.

### Weekly action plan

<img src="docs/screenshots/06-weekly-action-plan.png" alt="Weekly action plan" width="760">

The core of the product. Weather, crop stages and irrigation needs are turned into a short, prioritised to-do list: irrigation volumes per field, the best hours to spray, and disease or pest risk periods (olive leaf spot, olive fly, tomato late blight). Each action has a "Why?" with the exact rule and its source, and can be marked as done. The plan is rule-based, so it is free, fast and gives the same answer every time.

### Photo diagnosis

<img src="docs/screenshots/07-photo-diagnosis.png" alt="Photo diagnosis">

A farmer photographs a tomato leaf and gets the most likely disease with probabilities. The model (MobileNetV3, trained on Google Colab) reaches 99 % on lab images but about 57 % on real field photos, and the app says so: the result is presented as an estimate to confirm, never as a diagnosis.

### AI assistant

<img src="docs/screenshots/08-assistant-suggestions.png" alt="AI assistant">

For questions the plan does not cover. Example questions help farmers who are unsure what to ask, a photo result can be attached, and questions can be typed or dictated.

### Answers with sources

<img src="docs/screenshots/09-assistant-answer.png" alt="Answers with sources">

The assistant combines the farm's data, live weather, irrigation figures and the photo result with passages from FAO and peer-reviewed documents. Every statement is tagged with its source, the confidence and limitations are shown, and the answer can be read aloud. It runs on free, open-weights models through a hosted API, so no model runs on the user's device.

### Conversation history

<img src="docs/screenshots/10-chat-history.png" alt="Conversation history">

Conversations are saved on the account and listed by date, so a farmer can come back to an earlier answer from any device. The panel can be searched, and conversations can be renamed or deleted; the panel itself can be hidden.

### Reopened conversation

<img src="docs/screenshots/11-chat-history-reopened.png" alt="Reopened conversation">

A reopened conversation shows exactly what the farmer saw, including citations, and follow-up questions keep its context.

### Account menu

<img src="docs/screenshots/12-user-menu.png" alt="Account menu">

Profile, settings, history and logout are one click away from any screen.

### Settings

<img src="docs/screenshots/13-settings.png" alt="Settings">

Preferences are stored on the account and follow the user across devices: saving conversations, the history panel, automatic read-aloud, the default farm for the assistant and the interface language. Users can also erase their whole history; analysed photos are never stored.

### Profile

<img src="docs/screenshots/14-profile.png" alt="Profile">

Name, language and password management.

### On a phone, and in Derja

Most farmers use a phone, so every screen is designed for it first: bottom navigation, large touch
targets, the camera opens directly for diagnosis, and the history opens as a drawer. The whole
interface is also available in Tunisian Derja, written right to left.

<p>
  <img src="docs/screenshots/15-mobile-dashboard.png" alt="Mobile dashboard" width="160">
  <img src="docs/screenshots/16-mobile-photo.png" alt="Mobile photo diagnosis" width="160">
  <img src="docs/screenshots/17-mobile-farm.png" alt="Mobile farm page" width="160">
  <img src="docs/screenshots/18-mobile-chat-history.png" alt="Mobile conversation history" width="160">
  <img src="docs/screenshots/19-mobile-user-menu.png" alt="Mobile account menu" width="160">
  <img src="docs/screenshots/20-mobile-derja-rtl.png" alt="Tunisian Derja interface" width="160">
</p>

## Services

| Service | Port (internal) | Database | Status |
|---|---|---|---|
| `api-gateway` | 8000 (published on `127.0.0.1:8000`) | – | Routing, token verification, health/readiness |
| `services/identity-service` | 8001 | `identity_db` | Register, login, profiles, roles, admin |
| `services/farm-service` | 8002 | `farm_db` | Farms, fields, crops, growth stages, farm journal |
| `services/weather-service` | 8003 | – (in-memory cache) | Open-Meteo forecasts, history, ET0, GDD, crop weather alerts |
| `services/irrigation-service` | 8004 | – (stateless) | FAO-56 crop water requirements and irrigation recommendations |
| `services/disease-detection-service` | 8005 | – (model files) | Tomato leaf disease classifier (ONNX), calibrated confidence |
| `services/ai-advisor-service` | 8006 | `advisor_db` (pgvector) | LangGraph advisor: farm, weather, irrigation, disease + cited knowledge base |

Only the gateway is published to the host. Public API paths are `/api/v1/<prefix>/...`:
`auth` and `users` → identity, `farms` → farm, `weather` → weather,
`irrigation` → irrigation, `disease` → disease detection, `advisor` → AI advisor.

## First-time setup

```powershell
Copy-Item .env.example .env            # then set POSTGRES_PASSWORD and JWT_SECRET_KEY
docker compose up -d --build
curl http://127.0.0.1:8000/health/ready
```

The databases are created automatically on an empty volume by
`infrastructure/database/init/01-create-databases.sh`. For an existing volume, run it
manually (idempotent):

```powershell
docker compose exec postgres sh /docker-entrypoint-initdb.d/01-create-databases.sh
```

PostgreSQL is published on `127.0.0.1:5440` (not 5432, which native Windows
PostgreSQL installs often occupy).

## Local development (without Docker for the Python services)

Each service has its own virtual environment and `.env` (copy `.env.example`; use the
same database password and `JWT_SECRET_KEY` as the root `.env`).

```powershell
docker compose up -d postgres

# Example: Identity Service (same pattern for the others)
cd services\identity-service
py -3.11 -m venv .venv
.venv\Scripts\python -m pip install -r requirements-dev.txt
Copy-Item .env.example .env
.venv\Scripts\python -m alembic upgrade head      # services with a database only
.venv\Scripts\python -m uvicorn app.main:app --port 8001 --reload
```

Ports: gateway 8000, identity 8001, farm 8002, weather 8003, irrigation 8004, disease 8005, advisor 8006.

## Authentication

| Method | Path (via gateway) | Access |
|---|---|---|
| POST | `/api/v1/auth/register` | Public. Always creates a `farmer` account |
| POST | `/api/v1/auth/login` | Public. Returns a bearer access token (30 min) |
| GET / PATCH | `/api/v1/users/me` | Authenticated. Read / update name, language and `preferences` |
| POST | `/api/v1/users/me/password` | Authenticated. Change password |
| GET | `/api/v1/users` | Admin. Paginated list (`limit`, `offset`) |
| PATCH | `/api/v1/users/{id}` | Admin. Change `role` or `is_active` |

`preferences` holds the app settings saved with the account (so they follow the user on
every device): `save_chat_history`, `show_history_panel`, `auto_read_aloud` and
`default_farm_id`. A PATCH changes only the keys it sends; unknown keys are rejected.

Send the token as `Authorization: Bearer <token>`. The gateway rejects missing or
invalid tokens before forwarding; each service verifies them again. All read the same
`JWT_SECRET_KEY`.

Roles: `farmer`, `technician`, `consultant`, `admin`. Languages: `fr`, `en`, `aeb`
(Tunisian Arabic). Bootstrap the first administrator from the command line:

```powershell
docker compose exec identity-service python -m app.cli promote-admin you@example.com
```

## Farm Service

All routes require a token. Users see only their own farms (others return 404);
admins see all farms and can filter with `?owner_id=`.

| Path (under `/api/v1`) | Methods |
|---|---|
| `/farms/catalog` | GET: allowed governorates, soils, irrigation methods, crops and stages |
| `/farms`, `/farms/{id}` | POST, GET (paginated) / GET, PATCH, DELETE (cascades) |
| `/farms/{id}/fields`, `.../fields/{id}` | POST, GET / GET, PATCH, DELETE |
| `.../fields/{id}/crops`, `.../crops/{id}` | POST, GET / GET, PATCH, DELETE |
| `.../crops/{id}/stages` | POST (record observation), GET (history) |
| `/farms/{id}/activities`, `.../activities/{id}` | POST, GET (filters: type, field, crop, dates) / DELETE |

Business rules: field areas cannot exceed the farm's declared area; the growth stage
must belong to the crop type; only `planned` crops may have a future planting date;
stage observations and activities cannot be dated in the future. Changing the
current growth stage is done by recording a stage observation (kept as history).

Growth stages:
- Tomato: FAO-56 stages `initial`, `development`, `mid_season`, `late_season`
  (Allen et al., 1998), used later by the Irrigation Service for Kc.
- Olive: simplified BBCH phenology (Sanz-Cortés et al., 2002): `dormancy`,
  `vegetative_growth`, `flowering`, `fruit_set`, `pit_hardening`, `fruit_maturation`.

## Weather Service

Data from [Open-Meteo](https://open-meteo.com/) (CC BY 4.0; attribution is included in
every response). **The free Open-Meteo API is for non-commercial use only.** Before a
commercial launch, subscribe and set `OPEN_METEO_FORECAST_URL` and
`OPEN_METEO_ARCHIVE_URL` (customer endpoints) and `OPEN_METEO_API_KEY`. No code change
is needed.

| Path (under `/api/v1/weather`) | Returns |
|---|---|
| `/current?latitude=&longitude=` | Current conditions |
| `/forecast?latitude=&longitude=&days=1..16&base_temperature=10` | Daily forecast, indicators, period summary |
| `/history?latitude=&longitude=&start_date=&end_date=` | ERA5 reanalysis, max 366 days (latest ~5 days may be missing) |
| `/risks?latitude=&longitude=&days=` | Rule-based alerts |
| `/farms/{farm_id}?days=` | All of the above at a farm's location (ownership checked by the farm service) |

Indicators: FAO-56 Penman-Monteith ET0 (computed by Open-Meteo), growing degree days
(`max(0, (Tmax + Tmin) / 2 - Tbase)`), and water balance (precipitation - ET0).
Alerts: frost, heat stress, heavy rain and strong wind (configurable screening
thresholds), tomato late blight conditions (Smith Period, Smith 1956), olive leaf
spot (peacock spot) conditions (wet hours at 3-25 °C, high risk at 16-21 °C, from the
olive leaf spot review in the knowledge base) and olive fly conditions (days with a
mean temperature of 22-29 °C, from the olive fly ecology review). The farm endpoint
also returns **spray windows** for the next 3 days: daytime hours with wind <= 15 km/h,
5-28 °C and no rain in the following 6 h (FAO PPP 217 advises against spraying in
strong wind; the numbers are configurable defaults). Each alert
states its rule and basis; alerts are indicative, not diagnoses. Responses are cached
in memory (forecast 30 min, history 6 h) per ~1 km cell.

## Irrigation Service

Implements FAO Irrigation and Drainage Paper 56 (Allen et al., 1998).

| Path (under `/api/v1/irrigation`) | Purpose |
|---|---|
| `/reference` | All parameters used, with sources |
| `POST /calculate` | Stateless calculation from explicit crop, field and daily weather inputs |
| `/farms/{farm_id}/fields/{field_id}?days=1..16&stage_progress=0.5` | Recommendation for each active crop on a field, from its recorded growth stage and the forecast |

Method and units:
- ETc = Kc × ET0 (Eq. 56), mm/day. Kc from Table 12: tomato 0.60 / 1.15 / 0.80
  (end range 0.70-0.90); olive 0.65 / 0.70 / 0.70 (for 40-60 % canopy ground cover).
  Kc is interpolated linearly in development and late stages. Optional climate
  adjustment of Kc mid/end (Eq. 62) in `/calculate`.
- Effective rain = fixed fraction of precipitation (default 80 %).
- Net irrigation = max(0, ΣETc - Σeffective rain) over the period; gross = net /
  application efficiency (drip 0.90, sprinkler 0.75, surface 0.60; FAO Training
  Manual 4). Volume: 1 mm on 1 ha = 10 m³; 1 mm on 1 m² = 1 L.
- TAW = 1000 (θFC - θWP) Zr (Eq. 82), RAW = p × TAW (Eq. 83), with Table 19 soil
  midpoints and Table 22 root depth and p (adjusted for ETc). The irrigation interval
  is the number of days until RAW is used; drip fields get daily amounts.

Known limitations (also returned in each result): no soil water carry-over from
before the period; olive Kc overestimates water use in sparse orchards; soil textures
not in FAO-56 Table 19 (e.g. clay loam) get no interval; the farm flow does not yet
apply the climate adjustment (needs daily RHmin and 2 m wind from the Weather Service).

## Disease Detection Service

`POST /api/v1/disease/analyze` (multipart: `image` = JPEG/PNG/WebP up to 8 MB, at least
128 px per side; `crop_type` = `tomato`) returns the top 3 conditions with calibrated
probabilities, an outcome (`likely` or `uncertain`), the model's accuracy on field
photos, and a disclaimer. It never presents a result as a diagnosis and gives no
treatment advice (that is the AI Advisor's job, grounded in sources). Images are
processed in memory and not stored. `GET /api/v1/disease/models` lists installed
models, classes, metrics and training-data licenses.

**Model**: torchvision MobileNetV3-Large (BSD-3-Clause, ImageNet-pretrained),
fine-tuned on 10 tomato classes and served with ONNX Runtime (MIT), so the service needs
no PyTorch (~70 MB RAM). Confidence is calibrated with temperature scaling; predictions
below 60 % or with less than a 15-point margin are reported as `uncertain`.

**Training** (Google Colab, nothing to install locally): open
`ml/disease-detection/train_tomato_colab.ipynb` in Colab, select a T4 GPU runtime,
Run all, then extract the downloaded `tomato_disease_model.zip` into
`services/disease-detection-service/models/tomato/` and restart the service. The
notebook is generated from `train_tomato.py` (`python build_notebook.py`).

**Data** (licenses checked at source): PlantVillage (Mohanty et al., 2016, CC BY-SA
3.0, lab photos) and PlantDoc (Singh et al., 2020, CC BY 4.0, field photos). Accuracy is
reported separately for field photos, the realistic figure for farmers.

**Current model** (`tomato-mnv3l-20261205-1839`, trained on Colab, 10 classes):

| Test set | Images | Accuracy | Macro-F1 | Calibration error |
|---|---|---|---|---|
| PlantVillage lab photos (held out) | 1,815 | 99.2 % | 0.99 | 0.01 |
| PlantDoc field photos (held out) | 69 | 56.5 % | 0.55 | 0.19 |

The gap is expected: lab photos show one leaf on a plain background. On field photos
the model is right a little more than half the time and is often overconfident, which
is why every result is an estimate to confirm with a technician. The field test set is
small (6–11 images per class) and has no spider mite or target spot images. The
weakest field classes are leaf mold and bacterial spot (often confused with Septoria).
More field photos from Tunisian farms are the main way to improve it.

**Olive is not supported yet**: no openly licensed olive leaf dataset exists (the
main published one, from Turkey, has no license). The API answers olive requests
with an explanation. Adding a crop needs only a new `models/<crop>/` folder and
catalog entries.

## AI Advisor Service

`POST /api/v1/advisor/ask` with `{"question", "language": "fr|en|aeb", "crop"?, "farm_id"?,
"field_id"?, "disease_analysis"?, "history"?}` returns a grounded answer, its confidence,
the citations it relies on (title, organization, year, license, page or section, excerpt),
the platform data used, and its limitations. `POST /api/v1/advisor/search` searches the
knowledge base directly; `GET /api/v1/advisor/sources` lists sources and licenses.

**Workflow (LangGraph)**: a planner picks specialists (LLM router, with a French/English/
Arabic/Derja keyword fallback); farm, weather, irrigation, disease and knowledge nodes run
in parallel, calling the other services with the user's own token (so access rules
always apply); a composer writes the answer from that context only. Citation tags not
backed by the context are removed, and confidence is capped by the evidence (no cited
source: at most medium; uncertain photo: low).

**Models (all open weights)**: answers through **OpenRouter**'s free models, tried in
order: NVIDIA **Nemotron 3.5 Super** (OpenMDW-1.1), Google **Gemma 4 31B** (Apache-2.0),
NVIDIA **Nemotron 3 Ultra**, Gemma 4 26B. Shared free models are often rate-limited
upstream; a model that answers 429 is skipped for a minute and the next one is used
(`OPENROUTER_MODELS` changes the list). Put the key in the root `.env` as
`OPENROUTER_API_KEY=...` and run `docker compose up -d ai-advisor-service`. Optional
fallbacks: Groq / Cerebras (Qwen3, Apache-2.0) via `GROQ_API_KEY` / `CEREBRAS_API_KEY`.
OpenRouter's free models are rate-limited (about 50 requests per day on a free account;
each question uses up to two requests). Without any key the advisor still returns the
cited evidence and farm data. Search uses **multilingual-e5-small** (MIT) on
CPU with ONNX Runtime; chunking uses LlamaIndex; vectors live in pgvector (HNSW index).

**Knowledge base**: curated in `services/ai-advisor-service/app/knowledge/sources.yaml`.
Every source records its license and how it was verified. Load or refresh it with:

```powershell
docker compose exec ai-advisor-service python -m app.knowledge.ingest
```

Sources marked `commercial_use: false` (FAO works under CC BY-NC-SA or plain FAO
copyright) are fine for development; set `KNOWLEDGE_COMMERCIAL_ONLY=true` in production
until FAO grants a license (FAO licence request form / copyright@fao.org).

## Weekly action plan

`GET /api/v1/advisor/farms/{farm_id}/plan` turns the other services' data into a short,
prioritised list of what to do this week: **urgent** (high risk within 48 h),
**this week**, and **good to know**. It covers weather alerts for the farm's crops,
disease and pest risk periods (olive fly only while olives have fruit), the next spray
window when a treatment may be needed (or a warning when there is none), the FAO-56
irrigation volume of each field, and reminders when a crop's growth stage is missing
or older than 30 days. Each action returns structured values (dates, m³, litres per
plant, hours) plus the rule and source behind it; the app writes the sentences in
French, English or Derja. The plan is rule-based (no LLM call), so it is free, fast
and reproducible, and it still works when a service is down, listing what is missing.

In the app the plan sits on the dashboard and on each farm page. Farmers can tick an
action as done, open "Why?" to see the rule and source, or ask the assistant about it.
The assistant also accepts **voice questions** and can **read answers aloud** (browser
Web Speech API, French, English and Tunisian Arabic; nothing is installed and no audio
goes to our servers).

## Conversation history and settings

When "Save my conversations" is on (the default), `POST /api/v1/advisor/ask` with
`"save_history": true` stores the question and the full structured answer (citations,
confidence, limitations) in `advisor_db`. Follow-up questions send `conversation_id`,
and the advisor uses the stored turns as context.

| Method | Path (via gateway) | |
|---|---|---|
| GET | `/api/v1/advisor/conversations` | The user's conversations, most recent first |
| GET | `/api/v1/advisor/conversations/{id}` | One conversation with its messages |
| PATCH | `/api/v1/advisor/conversations/{id}` | Rename (`title`) |
| DELETE | `/api/v1/advisor/conversations/{id}` | Delete one conversation |
| DELETE | `/api/v1/advisor/conversations` | Delete the whole history |

Every query is filtered by the user id from the verified token: another user's
conversation answers 404, including when it is passed as `conversation_id`.

In the app, the assistant shows the history in a side panel (grouped by date, with
search, rename and delete) that can be hidden; on phones it opens as a drawer. The
account button at the bottom of the sidebar (top right on phones) opens a menu with
the profile, settings, history and logout. The settings page saves immediately:
history on/off, history panel, automatic read-aloud, default farm for the assistant,
interface language, and "delete all history".

## Tests

Identity and Farm API tests use separate `identity_db_test` / `farm_db_test` databases
(created and migrated automatically; PostgreSQL must be running). The development
databases are not touched. Weather tests need no network: upstreams are mocked.

```powershell
cd api-gateway;                  .venv\Scripts\python -m pytest
cd services\identity-service;    .venv\Scripts\python -m pytest
cd services\farm-service;        .venv\Scripts\python -m pytest
cd services\weather-service;     .venv\Scripts\python -m pytest
cd services\irrigation-service;  .venv\Scripts\python -m pytest
docker build --target test services/disease-detection-service   # runs its tests in Docker
docker build --target test -t ai-farm-advisor-test services/ai-advisor-service
docker run --rm --network ai-farm-advisor_default --env-file .env -e POSTGRES_HOST=postgres `
  -e POSTGRES_PORT=5432 ai-farm-advisor-test python -m pytest -q   # + pgvector tests
```

## Database migrations (per service)

```powershell
cd services\identity-service     # or services\farm-service
.venv\Scripts\python -m alembic revision --autogenerate -m "describe change"
.venv\Scripts\python -m alembic upgrade head
.venv\Scripts\python -m alembic check     # fails if models and migrations drift
```

In Docker, services with a database apply pending migrations on startup.

## Conventions

- Configuration via environment variables only; every service ships a `.env.example`.
  `.env` files are git-ignored.
- One database per service; a service never reads another service's database.
- Runtime dependencies in `requirements.txt` (pinned), test tooling in `requirements-dev.txt`.
