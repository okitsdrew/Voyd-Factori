import { items } from '../data/items';
import { pieces } from '../data/pieces';
import type { Goal } from '../data/quests';
import { currentQuest, questProgress } from '../sim/quests';
import type { Simulation } from '../sim/Simulation';
import { el, rateText, setText } from './dom';

/** The current quest and how far along it is. */
export class QuestCard {
  private readonly title = el('h2');
  private readonly text = el('p');
  private readonly bar = el('progress', { max: 1, value: 0, ariaLabel: 'Quest progress' });
  private readonly progress = el('p', { className: 'hint' });
  readonly root = el('section', { id: 'quest' }, this.title, this.text, this.bar, this.progress);

  constructor(private readonly sim: Simulation) {}

  refresh(): void {
    const { state, rates } = this.sim;
    const quest = currentQuest(state);
    this.bar.hidden = !quest;
    if (!quest) {
      setText(this.title, 'Copper tier complete');
      setText(this.text, 'That’s everything for now. Iron comes next. Until then, see how tight you can pack it.');
      setText(this.progress, '');
      return;
    }
    const { now, needed } = questProgress(state, quest.goal);
    setText(this.title, `${state.quest.done + 1}) ${quest.title}`);
    setText(this.text, quest.text);
    this.bar.value = now / needed;
    const { goal } = quest;
    const live = goal.type === 'sustain' ? ` Right now: ${rateText(rates.perSecond(goal.item, state.tick))}.` : '';
    setText(this.progress, goalText(goal, now, needed) + live);
  }
}

function goalText(goal: Goal, now: number, needed: number): string {
  switch (goal.type) {
    case 'click':
      return `${now} / ${needed} clicks`;
    case 'deliver':
      return `${now} / ${needed} ${items.get(goal.item).plural} delivered`;
    case 'build':
      return `${now} / ${needed} ${pieces.get(goal.kind).name} placed`;
    case 'sustain':
      return `${rateText(goal.perSecond)} of ${items.get(goal.item).plural} for ${now} / ${needed} seconds.`;
  }
}
