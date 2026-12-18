import { Events, Listener } from '@sapphire/framework';
import type { Client } from 'discord.js';
import { loadAfk } from '../lib/afk';
import { automodSettings } from '../lib/automod/automodSettings';
import { linkService } from '../lib/automod/links';
import { wordFilter } from '../lib/automod/wordFilter';
import { PRESENCE_ACTIVITIES, PRESENCE_INTERVAL_MS } from '../lib/constants';
import { reportError } from '../lib/errors/reporter';
import { startTasks } from '../lib/tasks';

export class ReadyListener extends Listener<typeof Events.ClientReady> {
  public constructor(context: Listener.LoaderContext) {
    super(context, { event: Events.ClientReady, once: true });
  }

  public override async run(client: Client<true>) {
    const commandCount = this.container.stores.get('commands').size;
    this.container.logger.info(`Connected to Discord as ${client.user.tag}.`);
    this.container.logger.info(`Loaded ${commandCount} command${commandCount === 1 ? '' : 's'}.`);

    let index = 0;
    const rotate = () => {
      client.user.setActivity(PRESENCE_ACTIVITIES[index]);
      index = (index + 1) % PRESENCE_ACTIVITIES.length;
    };
    rotate();
    setInterval(rotate, PRESENCE_INTERVAL_MS);

    try {
      await wordFilter.load();
    } catch (error) {
      await reportError(error, { source: 'automod word filter load' });
    }

    try {
      await loadAfk();
      await linkService.load();
      await automodSettings.load();
    } catch (error) {
      await reportError(error, { source: 'afk, link and automod settings load' });
    }

    startTasks(client);
  }
}
