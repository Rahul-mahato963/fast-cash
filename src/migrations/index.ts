import * as migration_20260710_045628_move_kyc_profile_fields from './20260710_045628_move_kyc_profile_fields';
import * as migration_20260710_052000_allow_user_account_delete from './20260710_052000_allow_user_account_delete';
import * as migration_20260710_060000_add_officer_tokens from './20260710_060000_add_officer_tokens';
import * as migration_20260712_000000_add_upi_payment_accounts from './20260712_000000_add_upi_payment_accounts';
import * as migration_20260715_000000_add_payment_app_numbers from './20260715_000000_add_payment_app_numbers';

export const migrations = [
  {
    up: migration_20260710_045628_move_kyc_profile_fields.up,
    down: migration_20260710_045628_move_kyc_profile_fields.down,
    name: '20260710_045628_move_kyc_profile_fields'
  },
  {
    up: migration_20260710_052000_allow_user_account_delete.up,
    down: migration_20260710_052000_allow_user_account_delete.down,
    name: '20260710_052000_allow_user_account_delete'
  },
  {
    up: migration_20260710_060000_add_officer_tokens.up,
    down: migration_20260710_060000_add_officer_tokens.down,
    name: '20260710_060000_add_officer_tokens'
  },
  {
    up: migration_20260712_000000_add_upi_payment_accounts.up,
    down: migration_20260712_000000_add_upi_payment_accounts.down,
    name: '20260712_000000_add_upi_payment_accounts'
  },
  {
    up: migration_20260715_000000_add_payment_app_numbers.up,
    down: migration_20260715_000000_add_payment_app_numbers.down,
    name: '20260715_000000_add_payment_app_numbers'
  },
];
