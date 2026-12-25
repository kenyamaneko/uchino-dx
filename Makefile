.PHONY: install-frontend-browser generate-worker-types lint check-deploy test-backend test-master-seed test-frontend test-scenario check-local-runtime check-dev-worker test-scenario-dev check-master-seed apply-master-seed check-d1-master-count check-d1-bookmark restore-d1 deploy-dev release

# リポジトリの外に残さないため、シナリオテストに使うブラウザをフロントエンドのフォルダの中に置く。
export PLAYWRIGHT_BROWSERS_PATH := $(CURDIR)/frontend/.playwright-browsers

install-frontend-browser:
	cd frontend && npx playwright install --only-shell chromium

# Worker の型定義は、wrangler が設定 (backend/wrangler.jsonc) から生成するファイルで、Git で管理しないため、型を使う検査の前に作る。
generate-worker-types:
	npm run types --prefix backend

# Terraform の検査は、既定のデータフォルダを使うとセットアップで初期化した状態ファイルの設定 (infra/environments/*/.terraform) と干渉するため、専用のデータフォルダを使う。
lint: generate-worker-types
	npm run lint
	npm run typecheck --prefix backend
	npm run typecheck --prefix frontend
	terraform fmt -check -recursive infra
	TF_DATA_DIR=$(CURDIR)/.terraform-lint/dev terraform -chdir=infra/environments/dev init -backend=false -input=false
	TF_DATA_DIR=$(CURDIR)/.terraform-lint/dev terraform -chdir=infra/environments/dev validate
	TF_DATA_DIR=$(CURDIR)/.terraform-lint/prod terraform -chdir=infra/environments/prod init -backend=false -input=false
	TF_DATA_DIR=$(CURDIR)/.terraform-lint/prod terraform -chdir=infra/environments/prod validate
	@# 利用回数のカウンタ (Durable Object) のクラスの削除は、保存した件数をすべて消すため、設定に入れさせない。
	@grep -nE 'deleted_classes|"state"[[:space:]]*:[[:space:]]*"deleted"' backend/wrangler.jsonc; status=$$?; \
		if [ $$status -eq 0 ]; then echo "backend/wrangler.jsonc に Durable Object のクラスの削除がある。保存した件数が消えるため入れない"; exit 1; \
		elif [ $$status -ne 1 ]; then echo "backend/wrangler.jsonc を読めず、Durable Object のクラスの削除を検査できない"; exit $$status; fi

check-deploy:
	npm run build --prefix frontend
	cd backend && npx wrangler deploy --dry-run --env dev

test-backend:
	cd backend && npx vitest run --outputFile.junit=test-results/junit-backend.xml

# 実物を用意できないことと、仕様どおりに動かないことを区別できるように、テストの前に、実物を用意できることを確かめる。
check-local-runtime:
	cd backend && WRANGLER_LOG=error npx tsx scripts/check-local-runtime.ts

test-master-seed: check-local-runtime
	cd backend && npx vitest run -c vitest.command.config.ts

test-frontend:
	cd frontend && npx vitest run --outputFile.junit=test-results/junit-frontend.xml

test-scenario: check-local-runtime
	cd frontend && npx playwright test -c playwright.scenario.config.ts

check-dev-worker:
	$(if $(DEV_BASE_URL),,$(error DEV_BASE_URL が未指定で dev 環境のシナリオテストを始められないため、AI との接続は未確認。DEV_BASE_URL に dev の Worker の公開 URL (https) を指定する))
	curl --fail --silent --show-error --output /dev/null --max-time 30 $(DEV_BASE_URL) || { echo 'dev の Worker に接続できず dev 環境のシナリオテストを始められないため、AI との接続は未確認。DEV_BASE_URL の値と dev へのデプロイの結果を確認する'; exit 1; }

test-scenario-dev:
	cd frontend && npx playwright test -c playwright.scenario-dev.config.ts

# 環境の変数 ENVIRONMENT が dev でも prod でもなければエラーにする。引数 1: ターゲットの名前。
require_environment = $(if $(filter dev prod,$(ENVIRONMENT)),,$(error ENVIRONMENT に dev か prod を指定する (例: make $(1) ENVIRONMENT=dev)))

# 確認の入力を求め、入力が違えば中止する。引数 1: 確認の文。引数 2: 入力させる語。
confirm = @printf '%s\n続けるには %s と入力する: ' '$(1)' '$(2)' && read answer && [ "$$answer" = '$(2)' ] || { echo '中止した'; exit 1; }

# 診断マスターのファイルの場所の変数 MASTER_SEED_FILE が空ならエラーにする。引数 1: ターゲットの名前。
require_master_seed_file = $(if $(MASTER_SEED_FILE),,$(error MASTER_SEED_FILE に診断マスターのファイルの場所を指定する (例: make $(1) ENVIRONMENT=dev MASTER_SEED_FILE=診断マスターのファイルの場所)))

check-master-seed:
	$(call require_environment,check-master-seed)
	$(call require_master_seed_file,check-master-seed)
	npm run seed:insert-missing --prefix backend -- --target $(ENVIRONMENT) --master-seed-file "$(MASTER_SEED_FILE)"

apply-master-seed:
	$(call require_environment,apply-master-seed)
	$(call require_master_seed_file,apply-master-seed)
	$(call confirm,$(ENVIRONMENT) の D1 に診断マスターの差分を投入する。取り消せない,$(ENVIRONMENT))
	npm run seed:insert-missing --prefix backend -- --target $(ENVIRONMENT) --master-seed-file "$(MASTER_SEED_FILE)" --apply

check-d1-master-count:
	$(call require_environment,check-d1-master-count)
	npx --prefix backend wrangler d1 execute DB --remote --env $(ENVIRONMENT) --config backend/wrangler.jsonc --command "SELECT count(*) AS count FROM business_model"

# 戻す時点の変数 TIMESTAMP (UTC の RFC 3339 形式) が空ならエラーにする。引数 1: ターゲットの名前。
require_timestamp = $(if $(TIMESTAMP),,$(error TIMESTAMP に戻す時点を UTC の RFC 3339 形式で指定する (例: make $(1) ENVIRONMENT=prod TIMESTAMP=2026-12-12T03:00:00Z)))

check-d1-bookmark:
	$(call require_environment,check-d1-bookmark)
	$(call require_timestamp,check-d1-bookmark)
	npx --prefix backend wrangler d1 time-travel info DB --env $(ENVIRONMENT) --config backend/wrangler.jsonc --timestamp $(TIMESTAMP)

# 復元の取り消しは、復元の直前の時点を示すブックマークに戻すため、戻す時点を TIMESTAMP か BOOKMARK のどちらか一つで指定させる。引数 1: ターゲットの名前。
require_restore_point = $(if $(filter 1,$(words $(TIMESTAMP) $(BOOKMARK))),,$(error TIMESTAMP (UTC の RFC 3339 形式) か BOOKMARK (復元の直前の時点を示すブックマーク) のどちらか一つを指定する (例: make $(1) ENVIRONMENT=prod BOOKMARK=00000085-0000024c-00004c6d-8e61117bf38d7adb71b934ebe04fc799)))

restore-d1:
	$(call require_environment,restore-d1)
	$(call require_restore_point,restore-d1)
	$(call confirm,$(ENVIRONMENT) の D1 を $(or $(TIMESTAMP),$(BOOKMARK)) の時点に復元する。復元した後の書き込みは失われる,$(ENVIRONMENT))
	npx --prefix backend wrangler d1 time-travel restore DB --env $(ENVIRONMENT) --config backend/wrangler.jsonc $(if $(BOOKMARK),--bookmark $(BOOKMARK),--timestamp $(TIMESTAMP))

deploy-dev:
	gh workflow run deploy-dev.yml --ref main

release:
	$(if $(filter patch minor major,$(BUMP_KIND)),,$(error BUMP_KIND に patch・minor・major のどれかを指定する (例: make release BUMP_KIND=patch)))
	$(call confirm,main のコミットに $(BUMP_KIND) のバージョンタグを打ち prod へデプロイする。取り消せない,prod)
	gh workflow run release.yml --ref main --raw-field bump_kind=$(BUMP_KIND)
