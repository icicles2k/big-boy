import type { Args, Command } from '@sapphire/framework';
import type { Message } from 'discord.js';
import { LifeguardCommand } from '../../lib/structures/LifeguardCommand';

export class JigsawCommand extends LifeguardCommand {
  public constructor(context: Command.LoaderContext) {
    super(context, {
      name: 'jigsaw',
      description: 'Aw hell naw...',
      category: 'fun',
      staffOnly: true,
      cooldownSeconds: 900,
      flags: ['goodending', 'australia', 'british'],
      usage: 'jigsaw [--goodending | --australia | --british]'
    });
  }

  public override async messageRun(message: Message<true>, args: Args) {
    if (args.getFlags('goodending')) {
      await message.reply('aw hell yeah jigwaw, you da goat :speaking_head: :goat: :bangbang:');
    } else if (args.getFlags('australia')) {
      await message.reply(
        'your final challenge, let the missus go through your phone... nah, your taking the piss jigsaw :flag_au: :kangaroo: :upside_down:'
      );
    } else if (args.getFlags('british')) {
      await message.reply(
        'oi, your final quest init, allow your bae to go through your mobile device... oi mate, your bloody delusional jigsaw :flag_gb: :coffee: :cake:'
      );
    } else {
      await message.reply('Aw hell naw Jigsaw, yo ahh tweaking :sob: :sob: :fire: :x:');
    }
  }
}
