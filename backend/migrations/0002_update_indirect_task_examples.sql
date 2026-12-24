-- 診断マスターの投入後に個別に書き換えた説明を残すため、旧版の文と一致する行だけを更新する。
UPDATE indirect_task SET check_content = '応募の受付、選考、応募者への連絡'
WHERE id = '01a262b7-24b7-773d-8e16-ee305f46da0c' AND check_content = '応募受付、選考、候補者との連絡' AND deleted_at IS NULL;
--> statement-breakpoint
UPDATE indirect_task SET check_content = '希望シフトの収集、シフトの作成、勤怠の集計'
WHERE id = '01a262b7-24b8-75e1-9eb0-044d305c7896' AND check_content = '希望収集、シフト、勤怠の集計' AND deleted_at IS NULL;
--> statement-breakpoint
UPDATE indirect_task SET check_content = '勤怠の取り込みと計算、外部委託の管理'
WHERE id = '01a262b7-24b9-7719-a66a-fbf6a8bc6903' AND check_content = '勤怠の取り込み、計算、外部委託の範囲' AND deleted_at IS NULL;
--> statement-breakpoint
UPDATE indirect_task SET check_content = '入退社の手続き、従業員情報の更新'
WHERE id = '01a262b7-24ba-70f0-8fe1-9e96db6fd343' AND check_content = '入退社手続、従業員情報の更新' AND deleted_at IS NULL;
--> statement-breakpoint
UPDATE indirect_task SET check_content = '立替経費の申請と承認、領収書の管理'
WHERE id = '01a262b7-24bb-77ef-9168-482c81c3f4e9' AND check_content = '立替の申請、承認、領収書の管理' AND deleted_at IS NULL;
--> statement-breakpoint
UPDATE indirect_task SET check_content = '売上や支出の取り込み、照合、記帳'
WHERE id = '01a262b7-24bc-72dd-ad44-18a078bca409' AND check_content = '売上・支出の取り込み、照合、記帳' AND deleted_at IS NULL;
--> statement-breakpoint
UPDATE indirect_task SET check_content = '請求書の発行、取引との照合、入金の確認'
WHERE id = '01a262b7-24bd-74ec-8165-e816f6054d64' AND check_content = '請求書の発行、取引との照合、入金確認' AND deleted_at IS NULL;
--> statement-breakpoint
UPDATE indirect_task SET check_content = '発注、納品書と請求書の照合、支払いの確認'
WHERE id = '01a262b7-24be-730b-9ded-be0570b1bc84' AND check_content = '発注、納品と請求の照合、支払状況' AND deleted_at IS NULL;
--> statement-breakpoint
UPDATE indirect_task SET check_content = '郵便物の管理、代表窓口での対応、社内への連絡'
WHERE id = '01a262b7-24bf-70b1-bd9c-72113fe14e1e' AND check_content = '郵便・代表窓口・社内連絡' AND deleted_at IS NULL;
--> statement-breakpoint
UPDATE indirect_task SET check_content = '端末やアカウントの管理、セキュリティ対策、バックアップ'
WHERE id = '01a262b7-24c0-7564-833c-b4fa80e43045' AND check_content = '端末・アカウント管理、セキュリティ・バックアップ' AND deleted_at IS NULL;
--> statement-breakpoint
UPDATE indirect_task SET check_content = '作業手順や判断基準の共有、引き継ぎ資料の作成'
WHERE id = '01a262b7-24c1-73d3-a28f-f9fbb2dc1b75' AND check_content = '手順、判断の基準、引き継ぎ資料の共有' AND deleted_at IS NULL;
--> statement-breakpoint
UPDATE indirect_task SET check_content = '設備の空き状況の確認、点検の記録、利用停止の連絡'
WHERE id = '01a262b7-24c2-75b4-861c-bc576d699228' AND check_content = '空き状況、点検履歴、利用停止の共有' AND deleted_at IS NULL;
--> statement-breakpoint
UPDATE indirect_task SET check_content = '在庫の確認、補充、貸し出しの記録'
WHERE id = '01a262b7-24c3-7568-81a7-9978e12aaa9c' AND check_content = '在庫、補充、貸出の記録' AND deleted_at IS NULL;
--> statement-breakpoint
UPDATE indirect_task SET check_content = '施設の契約更新、修繕の手配'
WHERE id = '01a262b7-24c4-76a8-bc91-00fcefb976b6' AND check_content = '施設の契約、更新期限、修繕手配' AND deleted_at IS NULL;
--> statement-breakpoint
UPDATE indirect_task SET check_content = '予算と実績の比較、入出金の見通しの確認'
WHERE id = '01a262b7-24c5-7179-962b-ee9232b428cf' AND check_content = '予算と実績の比較、入出金の見通し' AND deleted_at IS NULL;
--> statement-breakpoint
UPDATE indirect_task SET check_content = '締結した契約書の保管、保管場所と更新期限の管理'
WHERE id = '01a262b7-24c6-716c-9159-08a86d81011b' AND check_content = '締結済み契約、保管場所、更新期限' AND deleted_at IS NULL;
--> statement-breakpoint
UPDATE indirect_task SET check_content = '申請経路の設定、承認者と処理状況の確認'
WHERE id = '01a262b7-24c7-7146-8a40-6090c690798b' AND check_content = '申請経路、承認者、処理状況' AND deleted_at IS NULL;
--> statement-breakpoint
UPDATE indirect_task SET check_content = '届出や点検の期限管理、対応記録の保管、指摘事項の改善'
WHERE id = '01a262b7-24c8-75cf-a2d5-fb8237334aaf' AND check_content = '届出や点検の期限、対応証跡、是正状況' AND deleted_at IS NULL;
