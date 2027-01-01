// Which entrance a drawn thing came in with, and whether its native view is the one it was before (test helpers, not a suite).
import { Entrance } from '../../../../design/pg/motion/Enter';
import type { Node } from './rt';

/** The nearest entrance around `n`. */
export function entranceOf(n: Node): Node {
  let p: Node | null = n.parent;
  while (p && p.type !== Entrance) p = p.parent;
  return p as Node;
}
/** The drawn views with this testID. */
export const drawn = (root: Node, id: string) => root.findAll((n) => n.props.testID === id && typeof n.type === 'string');
/** The view itself on the phone: the same one as long as nothing was mounted anew. */
export const nativeView = (n: Node): unknown => (n as unknown as { _fiber: { stateNode: unknown } })._fiber.stateNode;
