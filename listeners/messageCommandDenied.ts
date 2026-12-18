import { Events, Listener, type MessageCommandDeniedPayload, type UserError } from '@sapphire/framework';
import { logger } from '../lib/logging/logger';
import { noop } from '../lib/utils/common';
import { formatDuration } from '../lib/utils/duration';
import { sendTemporary } from '../lib/utils/embeds';
import { OWNER_ONLY_IDENTIFIER } from '../preconditions/OwnerOnly';
import { COOLDOWN_IDENTIFIER, type CooldownErrorContext } from '../preconditions/SqliteCooldown';
import { STAFF_ONLY_IDENTIFIER } from '../preconditions/StaffOnly';

/** Runs when a precondition (staff only, cooldown, ...) stops a command. */
export class MessageCommandDeniedListener extends Listener<typeof Events.MessageCommandDenied> {
  public constructor(context: Listener.LoaderContext) {
    super(context, { event: Events.MessageCommandDenied });
  }

  public override async run(error: UserError, { message, command }: MessageCommandDeniedPayload) {
    switch (error.identifier) {
      case STAFF_ONLY_IDENTIFIER:
      case OWNER_ONLY_IDENTIFIER:
        // People without access just see their message disappear.
        await message.delete().catch(noop);
        return;

      case COOLDOWN_IDENTIFIER: {
        const { remainingMs } = error.context as CooldownErrorContext;
        await sendTemporary(
          message,
          `You may use the ${command.name} command again in **${formatDuration(remainingMs)}**.`,
          3000
        );
        return;
      }

      default:
        // Commands used in DMs and similar cases are ignored quietly.
        logger.debug(`Command "${command.name}" denied for ${message.author.id}: ${error.identifier}`);
    }
  }
}
