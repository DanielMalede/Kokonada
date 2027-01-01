// This phone's part of a proof (src/auth/installationProof.ts): the server's nonce and the installation key.
import { accountApi } from '../auth/accountApi';
import type { InstallationProofDeps } from '../auth/installationProof';
import * as Installation from '../native/installation';

export const thisPhone: InstallationProofDeps = { supported: Installation.isSupported, nonce: accountApi.nonce, sign: Installation.sign };
