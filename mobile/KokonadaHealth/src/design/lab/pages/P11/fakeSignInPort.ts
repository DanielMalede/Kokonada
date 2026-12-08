// P11's fake sign-in port for the lab scenes (B1 P11 charter §1 PAGE SLICE). The implementation lives beside the page
// (src/pages/P11/fakeSignInPort.ts), so the page's tests use the same fake without any import edge into the lab.

export { createFakeSignInPort, holdSecFor, type FakeSignInOptions, type FakeSignInPort } from '../../../../pages/P11/fakeSignInPort';
