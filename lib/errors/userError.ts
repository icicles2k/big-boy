import { UserError } from '@sapphire/framework';

export const USER_ERROR_IDENTIFIER = 'lifeguard.user';

/**
 * An error whose message is safe and useful to show to the person who ran the
 * command (bad arguments, missing permissions, ...). Anything that is NOT a
 * UserError is treated as a bug and gets a UUID in the error handler.
 */
export function userError(message: string): UserError {
  return new UserError({ identifier: USER_ERROR_IDENTIFIER, message });
}
