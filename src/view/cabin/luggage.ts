import { Group, type Scene } from 'three';
import { flower, foil } from '../people/spring';
import { bearskin, cardboardCab, coffin, dinosaur, horse, kilt, snowman } from './costumes';
import type { CabProp } from '../../contracts/story';
import { group, discard, oval, sew } from '../people/pieces';
import { budgie, frontDoor, lamp, mattress } from '../people/winter';

interface Shot {
  cy: number;
  fov: number;
  hide?: boolean;
}
export class Luggage {
  private roster?: readonly { id: string }[];
  private items?: readonly CabProp[];
  private root = new Group();
  private shot?: Shot;
  private flap?: Group;
  private shade?: Group;
  private lean = 0;
  private snow?: Group;
  private puppet?: ReturnType<typeof horse>;
  private elapsed = 0;
  constructor(private scene: Scene) {}
  arrange(
    props: readonly CabProp[] | undefined,
    seats: readonly { id: string }[],
    dt: number,
    brake: number,
    heat = false,
    voice = 0
  ) {
    if (this.roster !== seats || (this.items !== props && this.items?.join() !== props?.join())) {
      this.roster = seats;
      this.items = props;
      this.elapsed = 0;
      this.dispose();
      this.root = group(this.scene, 0, 0, 0);
      this.root.rotation.y = Math.PI;
      this.shot = this.build(
        props ?? (seats.some((s) => s.id === 'eileen') ? ['lamp'] : []),
        seats.map((s) => s.id)
      );
    }
    this.lean += (Math.min(0.18, Math.max(-0.18, brake * 0.27)) - this.lean) * (1 - Math.exp(-7 * dt));
    if (this.shade) this.shade.rotation.z = 0.046 + this.lean * 0.52;
    if (this.flap) this.flap.rotation.x = -1.17 + this.lean * 5;
    if (this.snow) {
      this.elapsed += dt * (heat ? 6 : 1);
      const step = meltStage(props ?? [], this.elapsed);
      this.snow.scale.set(1 - step * 0.063, 1 - step * 0.156, 1);
      this.snow.position.y = 0.975 + 0.042 * step;
      this.snow.rotation.z = -0.039 - 0.039 * step + this.lean;
    }
    if (this.puppet) {
      this.puppet.jaw.position.y = 0.095 - 0.051 * voice;
      this.puppet.horse.rotation.z = this.lean * 0.44 + 0.035 * voice;
    }
    return this.shot;
  }
  private build(props: readonly CabProp[], ids: string[]): Shot | undefined {
    const root = this.root;
    if (props.includes('door') || ids.includes('carl')) {
      const { door, flap } = frontDoor(root);
      door.position.set(0, 1.392, -1.068);
      door.rotation.z = -0.027;
      this.flap = flap;
      return { cy: 1.447, fov: 20.2, hide: true };
    }
    if (ids.includes('laurie') && ids.includes('prewitt')) {
      // The camel overcoat lies across their laps. Two wrists disappear under its top fold.
      const lap = group(root, 0, 1.239, -1.23);
      for (let i = 0; i < 5; i++)
        oval(lap, i % 2 ? 0xa86f43 : 0xae794d, 0, -i * 0.034, 0, 0.304, 0.048, 0.119).rotation.z =
          0.025 * Math.sin(i * 7);
      sew(lap, 0.14);
    }
    if (props.includes('horse')) {
      this.puppet = horse(root);
      return { cy: 1.454, fov: 27, hide: true };
    }
    if (props.includes('grey-kilt')) {
      kilt(root);
      return { cy: 1.316, fov: 31.5 };
    }
    if (props.includes('cardboard-cab')) {
      cardboardCab(root);
      return { cy: 1.36, fov: 30.8 };
    }
    if (props.includes('foil-blanket')) {
      foil(root);
      return { cy: 1.469, fov: 23.4 };
    }
    if (props.includes('dinosaur')) {
      dinosaur(root);
      return { cy: 1.445, fov: 24 };
    }
    if (props.includes('covered-flower') || props.includes('corpse-flower')) {
      flower(root, props.includes('corpse-flower'));
      return { cy: 1.49, fov: 27.7 };
    }
    if (props.includes('bearskin')) {
      bearskin(root);
      return { cy: 1.379, fov: 29.1 };
    }
    if (props.includes('coffin')) {
      coffin(root);
      return { cy: 1.483, fov: 29.5 };
    }
    if (props.some((p) => p.startsWith('snowman'))) {
      this.snow = snowman(root);
      return { cy: 1.424, fov: 30.8 };
    }
    const moving = ids.includes('eileen');
    if (props.includes('lamp')) {
      const light = lamp(root);
      this.shade = light;
      light.position.set(-0.53, 1.477, -1.461);
    }
    if (props.includes('mattress')) {
      const bed = mattress(root);
      bed.position.set(0.637, 1.03, -1.563);
      bed.rotation.z = 0.07;
    }
    if (moving) {
      const cage = budgie(root);
      cage.position.set(-0.061, 1.222, -1.3);
      cage.scale.setScalar(0.84);
    }
    if (moving || this.shade || props.includes('mattress')) return { cy: 1.433, fov: 26.3 };
  }
  dispose() {
    discard(this.root);
    this.flap = this.shade = this.snow = this.puppet = undefined;
  }
}

// The script has three milestones. Time and the heater supply the intervening two.
export function meltStage(props: readonly CabProp[], elapsed: number) {
  return props.includes('snowman-melted') ? 4 : (props.includes('snowman-small') ? 2 : 0) + Number(elapsed >= 24);
}
