/**
 * Test setup (speed pass): turn on the checks that guard the simulation's fast paths, so any code
 * that breaks their rules fails a test instead of quietly computing something different.
 */
import { setVerifyCaches } from '@anno/sim';

setVerifyCaches(true);
