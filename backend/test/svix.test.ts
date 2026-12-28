import { describe, expect, it } from 'vitest';
import { pruefeSvix } from '../src/core/svix.js';

/** Pruefwert aus der Svix-Dokumentation („Verifying Webhooks Manually“). */
const GEHEIMNIS = 'whsec_plJ3nmyCDGBKInavdOK15jsl';
const TEXT = '{"event_type":"ping","data":{"success":true}}';
const koepfe = {
  'svix-id': 'msg_loFOjxBNrRLzqYUf',
  'svix-timestamp': '1731705121',
  'svix-signature': 'v1,rAvfW3dJ/X/qxhsaXPOyyCGmRKsaKWcsNccKXlIktD0=',
};
const DAMALS = 1731705121_000;

describe('pruefeSvix', () => {
  it('erkennt den offiziellen Pruefwert', () => expect(pruefeSvix(GEHEIMNIS, koepfe, TEXT, DAMALS)).toBe(true));
  it('nimmt eine von mehreren Signaturen', () =>
    expect(pruefeSvix(GEHEIMNIS, { ...koepfe, 'svix-signature': `v2,x v1,AAAA ${koepfe['svix-signature']}` }, TEXT, DAMALS)).toBe(true));
  it.each([
    ['veraenderter Text', koepfe, `${TEXT} `, DAMALS],
    ['zu alt', koepfe, TEXT, DAMALS + 301_000],
    ['aus der Zukunft', koepfe, TEXT, DAMALS - 301_000],
    ['andere Kennung', { ...koepfe, 'svix-id': 'msg_x' }, TEXT, DAMALS],
    ['ohne Signatur', { ...koepfe, 'svix-signature': undefined }, TEXT, DAMALS],
    ['falsche Fassung', { ...koepfe, 'svix-signature': koepfe['svix-signature'].replace('v1,', 'v2,') }, TEXT, DAMALS],
  ])('weist ab: %s', (_n, k, t, z) => expect(pruefeSvix(GEHEIMNIS, k, t, z)).toBe(false));
  it('weist ein leeres Geheimnis ab', () => expect(pruefeSvix('', koepfe, TEXT, DAMALS)).toBe(false));
});
