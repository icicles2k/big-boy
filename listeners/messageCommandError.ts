import { Events, Listener, UserError, type MessageCommandErrorPayload } from '@sapphire/framework';
import { reportError } from '../lib/errors/reporter';
import { errorEmbed, sendTemporary } from '../lib/utils/embeds';

/** Central handler for everything that goes wrong while a command runs. */
export class MessageCommandErrorListener extends Listener<typeof Events.MessageCommandError> {
  public constructor(context: Listener.LoaderContext) {
    super(context, { event: Events.MessageCommandError });
  }

  public override async run(error: unknown, { message, command }: MessageCommandErrorPayload) {
    // Expected problems (bad arguments, missing permissions): just explain them.
    if (error instanceof UserError) {
      await sendTemporary(message, error.message, 3000);
      return;
    }

    // Anything else is a bug: log it with a UUID the user can quote to staff.
    const errorId = await reportError(error, { command: command.name, message });
    await sendTemporary(
      message,
      errorEmbed(
        `An unexpected error occurred while running this command. You may try again in a few minutes.\nError ID: \`${errorId}\``
      ),
      15_000
    );
  }
}
