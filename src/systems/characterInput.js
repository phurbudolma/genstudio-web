/**
 * Module-level input state for the character controller.
 * Both the keyboard system (inside CharacterController) and the
 * on-screen Thumbstick UI write here. CharacterController reads
 * from it each frame in useFrame — no React re-renders involved.
 */

export const thumbstickState = { x: 0, y: 0 };
export const jumpRequest = { value: false };

export function setThumbstick(x, y) {
  thumbstickState.x = x;
  thumbstickState.y = y;
}

export function requestJump() {
  jumpRequest.value = true;
}

export function consumeJump() {
  const v = jumpRequest.value;
  jumpRequest.value = false;
  return v;
}
