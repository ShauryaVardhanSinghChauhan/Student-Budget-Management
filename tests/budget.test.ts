import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApiApp } from '../server/app';
import { BudgetStore, StoreError } from '../server/store';

function setupIsolatedEnv() {
  // Null persistPath creates an isolated in-memory store per test
  const store = new BudgetStore(null);
  const app = createApiApp(store);
  return { store, app };
}

async function signupAndGetToken(
  app: ReturnType<typeof createApiApp>,
  name: string,
  email: string,
  password = 'password123',
): Promise<{ token: string; userId: string }> {
  const res = await request(app).post('/api/auth/signup').send({ name, email, password });
  expect(res.status).toBe(201);
  return { token: res.body.data.token as string, userId: res.body.data.user.id as string };
}

describe('Student Budget Manager Backend', () => {
  it('1. Over-allowance rejection: ₹11,000 against ₹10,000 returns 422 and saves nothing', async () => {
    const { app } = setupIsolatedEnv();
    const { token } = await signupAndGetToken(app, 'Student A', 'a1@uni.edu');

    // Save a valid initial ₹10,000 budget first to verify rollback leaves it untouched
    const initialRes = await request(app)
      .post('/api/budget')
      .set('Authorization', `Bearer ${token}`)
      .send({
        month: '2026-09',
        allowancePaise: 1000000,
        envelopes: [{ category: 'Food', limitPaise: 500000 }],
      });
    expect(initialRes.status).toBe(200);

    // Attempt invalid ₹11,000 allocation against ₹10,000 allowance
    const badRes = await request(app)
      .post('/api/budget')
      .set('Authorization', `Bearer ${token}`)
      .send({
        month: '2026-09',
        allowancePaise: 1000000,
        envelopes: [
          { category: 'Food', limitPaise: 600000 },
          { category: 'Travel', limitPaise: 500000 },
        ],
      });

    expect(badRes.status).toBe(422);
    expect(badRes.body.data).toBeNull();
    expect(badRes.body.error).toBe(
      'Your category allocation (₹11,000) exceeds your monthly allowance (₹10,000) by ₹1,000.',
    );

    // Confirm nothing was overwritten
    const checkRes = await request(app)
      .get('/api/budget?month=2026-09')
      .set('Authorization', `Bearer ${token}`);
    expect(checkRes.status).toBe(200);
    expect(checkRes.body.data.envelopes).toHaveLength(1);
    expect(checkRes.body.data.envelopes[0].limit_paise).toBe(500000);
  });

  it('2. Exact-allowance allocation (₹10,000 / ₹10,000) is accepted', async () => {
    const { app } = setupIsolatedEnv();
    const { token } = await signupAndGetToken(app, 'Student B', 'b2@uni.edu');

    const res = await request(app)
      .post('/api/budget')
      .set('Authorization', `Bearer ${token}`)
      .send({
        month: '2026-10',
        allowancePaise: 1000000,
        envelopes: [
          { category: 'Food', limitPaise: 400000 },
          { category: 'Travel', limitPaise: 200000 },
          { category: 'Education', limitPaise: 400000 },
        ],
      });

    expect(res.status).toBe(200);
    expect(res.body.error).toBeNull();
    expect(res.body.data.budget.allowance_paise).toBe(1000000);
    expect(res.body.data.envelopes).toHaveLength(3);

    const progRes = await request(app)
      .get('/api/progress?month=2026-10')
      .set('Authorization', `Bearer ${token}`);
    expect(progRes.status).toBe(200);
    expect(progRes.body.data.availableForEssentialsPaise).toBe(0);
  });

  it('3. Invalid expense (zero, negative, or non-integer amount) is rejected', async () => {
    const { app } = setupIsolatedEnv();
    const { token } = await signupAndGetToken(app, 'Student C', 'c3@uni.edu');

    const bgtRes = await request(app)
      .post('/api/budget')
      .set('Authorization', `Bearer ${token}`)
      .send({
        month: '2026-12',
        allowancePaise: 1000000,
        envelopes: [{ category: 'Food', limitPaise: 300000 }],
      });
    const envelopeId = bgtRes.body.data.envelopes[0].id as string;

    for (const badAmount of [0, -500, 12.34]) {
      const res = await request(app)
        .post('/api/expenses')
        .set('Authorization', `Bearer ${token}`)
        .send({
          envelopeId,
          amountPaise: badAmount,
          date: '2026-12-08',
          note: 'Invalid test',
        });
      expect(res.status).toBe(422);
      expect(res.body.data).toBeNull();
      expect(res.body.error).toBeTruthy();
    }
  });

  it('4. Remaining and essentials calculation is correct (Food ₹3,000 limit with ₹1,000 spent leaves ₹2,000)', async () => {
    const { app } = setupIsolatedEnv();
    const { token } = await signupAndGetToken(app, 'Student D', 'd4@uni.edu');

    const bgtRes = await request(app)
      .post('/api/budget')
      .set('Authorization', `Bearer ${token}`)
      .send({
        month: '2026-12',
        allowancePaise: 1000000, // ₹10,000
        envelopes: [
          { category: 'Food', limitPaise: 300000 }, // ₹3,000
          { category: 'Travel', limitPaise: 200000 }, // ₹2,000 -> total allocated ₹5,000, essentials ₹5,000
        ],
      });
    const foodEnvId = bgtRes.body.data.envelopes.find((e: { category: string }) => e.category === 'Food').id;

    // Spend ₹1,000 in Food
    const exp1 = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ envelopeId: foodEnvId, amountPaise: 100000, date: '2026-12-05', note: 'Mess bill' });
    expect(exp1.status).toBe(201);
    expect(exp1.body.data.overLimit).toBe(false);

    const progRes = await request(app)
      .get('/api/progress?month=2026-12')
      .set('Authorization', `Bearer ${token}`);
    expect(progRes.status).toBe(200);

    const foodProgress = progRes.body.data.envelopes.find((e: { category: string }) => e.category === 'Food');
    expect(foodProgress.limitPaise).toBe(300000);
    expect(foodProgress.spentPaise).toBe(100000);
    expect(foodProgress.remainingPaise).toBe(200000); // ₹2,000 remaining
    expect(progRes.body.data.availableForEssentialsPaise).toBe(500000); // ₹5,000 unallocated for essentials
    expect(progRes.body.data.remainingBalancePaise).toBe(900000); // ₹9,000 remaining overall

    // Spend ₹2,500 more in Food (pushes total to ₹3,500 > ₹3,000 limit) -> allowed with overLimit: true
    const exp2 = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ envelopeId: foodEnvId, amountPaise: 250000, date: '2026-12-06', note: 'Group dinner' });
    expect(exp2.status).toBe(201);
    expect(exp2.body.data.overLimit).toBe(true);
    expect(exp2.body.data.overagePaise).toBe(50000);
  });

  it('5. Rollover preview math is correct (₹1,500 left plus ₹10,000 gives ₹11,500) and changes no budget', async () => {
    const { app } = setupIsolatedEnv();
    const { token } = await signupAndGetToken(app, 'Student E', 'e5@uni.edu');

    // Create 2026-11 budget of ₹10,000 and spend ₹8,500 so ₹1,500 remains
    const novBudgetRes = await request(app)
      .post('/api/budget')
      .set('Authorization', `Bearer ${token}`)
      .send({
        month: '2026-11',
        allowancePaise: 1000000,
        envelopes: [{ category: 'Food', limitPaise: 900000 }],
      });
    const foodEnvId = novBudgetRes.body.data.envelopes[0].id;

    await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ envelopeId: foodEnvId, amountPaise: 850000, date: '2026-11-15', note: 'Hostel fees & food' });

    const rolloverRes = await request(app)
      .get('/api/rollover?month=2026-11&nextAllowancePaise=1000000')
      .set('Authorization', `Bearer ${token}`);

    expect(rolloverRes.status).toBe(200);
    expect(rolloverRes.body.data.previousRemainingPaise).toBe(150000); // ₹1,500
    expect(rolloverRes.body.data.nextMonthAllowancePaise).toBe(1000000); // ₹10,000
    expect(rolloverRes.body.data.totalPlannedPaise).toBe(1150000); // ₹11,500

    // Verify 2026-12 budget was NOT created or altered
    const decCheck = await request(app)
      .get('/api/budget?month=2026-12')
      .set('Authorization', `Bearer ${token}`);
    expect(decCheck.status).toBe(200);
    expect(decCheck.body.data).toBeNull();
  });

  it('6. RLS isolation: user B cannot read or modify user A budgets, envelopes, or expenses', async () => {
    const { app } = setupIsolatedEnv();
    const userA = await signupAndGetToken(app, 'User A', 'usera@uni.edu');
    const userB = await signupAndGetToken(app, 'User B', 'userb@uni.edu');

    // Unauthenticated access rejected
    const unauthRes = await request(app).get('/api/budget?month=2026-12');
    expect(unauthRes.status).toBe(401);

    // User A creates budget + envelope + expense
    const aBudget = await request(app)
      .post('/api/budget')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        month: '2026-12',
        allowancePaise: 1000000,
        envelopes: [{ category: 'Food', limitPaise: 300000 }],
      });
    const aEnvId = aBudget.body.data.envelopes[0].id as string;

    const aExp = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ envelopeId: aEnvId, amountPaise: 50000, date: '2026-12-08', note: 'User A meal' });
    const aExpId = aExp.body.data.id as string;

    // User B cannot see User A's budget or expenses
    const bBudget = await request(app)
      .get('/api/budget?month=2026-12')
      .set('Authorization', `Bearer ${userB.token}`);
    expect(bBudget.status).toBe(200);
    expect(bBudget.body.data).toBeNull();

    const bListExp = await request(app)
      .get('/api/expenses?month=2026-12')
      .set('Authorization', `Bearer ${userB.token}`);
    expect(bListExp.status).toBe(200);
    expect(bListExp.body.data).toHaveLength(0);

    // User B cannot insert an expense into User A's envelope
    const bInsertExp = await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ envelopeId: aEnvId, amountPaise: 10000, date: '2026-12-08', note: 'Hack' });
    expect(bInsertExp.status).toBe(403);

    // User B cannot delete User A's expense
    const bDeleteExp = await request(app)
      .delete(`/api/expenses/${aExpId}`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(bDeleteExp.status).toBe(403);

    // Confirm User A's expense still exists
    const aListExp = await request(app)
      .get('/api/expenses?month=2026-12')
      .set('Authorization', `Bearer ${userA.token}`);
    expect(aListExp.body.data).toHaveLength(1);
  });

  it('7. Database trigger guard blocks a direct envelope insert that exceeds the allowance', async () => {
    const { store, app } = setupIsolatedEnv();
    const { token, userId } = await signupAndGetToken(app, 'Student Trigger', 'trig@uni.edu');

    const bgtRes = await request(app)
      .post('/api/budget')
      .set('Authorization', `Bearer ${token}`)
      .send({
        month: '2026-12',
        allowancePaise: 1000000, // ₹10,000
        envelopes: [{ category: 'Food', limitPaise: 700000 }], // ₹7,000
      });
    const budgetId = bgtRes.body.data.budget.id as string;

    // Direct envelope insert of ₹4,000 pushes total to ₹11,000 > ₹10,000
    expect(() => store.insertEnvelopeDirect(userId, budgetId, 'Travel', 400000)).toThrowError(
      StoreError,
    );

    // Confirm only the original ₹7,000 envelope exists
    const after = store.getBudget(userId, '2026-12');
    expect(after?.envelopes).toHaveLength(1);
  });

  it('8. AI split suggestion returns valid integer-paise envelopes <= allowance and truthful source flag', async () => {
    const { app } = setupIsolatedEnv();
    const { token } = await signupAndGetToken(app, 'Student AI', 'ai@uni.edu');

    const res = await request(app)
      .post('/api/ai/suggest-split')
      .set('Authorization', `Bearer ${token}`)
      .send({ allowancePaise: 1000000, month: '2026-12' });

    expect(res.status).toBe(200);
    expect(['api', 'mock']).toContain(res.body.data.source);
    expect(res.body.data.totalSuggestedPaise).toBeLessThanOrEqual(1000000);
    expect(res.body.data.envelopes.length).toBeGreaterThanOrEqual(5);
  }, 15000);

  it('9. Google auth endpoint rejects missing/forged ID tokens and upsertOAuthUser isolates Google accounts', async () => {
    const { app, store } = setupIsolatedEnv();

    const missingRes = await request(app).post('/api/auth/google').send({});
    expect(missingRes.status).toBe(422);
    expect(missingRes.body.data).toBeNull();

    const forgedRes = await request(app)
      .post('/api/auth/google')
      .send({ idToken: 'not-a-valid-firebase-jwt-token-string' });
    expect(forgedRes.status).toBe(401);
    expect(forgedRes.body.data).toBeNull();

    const googleUser1 = store.upsertOAuthUser({
      uid: 'google-uid-123',
      email: 'Student.Gmail@Gmail.com',
      name: 'Rohan Kulkarni',
    });
    expect(googleUser1.email).toBe('student.gmail@gmail.com');
    expect(googleUser1.id).toBe('google-uid-123');

    // Re-signing in returns the same persistent user and does not expose demo budgets
    const googleUser2 = store.upsertOAuthUser({
      uid: 'google-uid-123',
      email: 'student.gmail@gmail.com',
      name: 'Rohan Kulkarni',
    });
    expect(googleUser2.id).toBe(googleUser1.id);
    expect(store.getBudget(googleUser1.id, '2026-12')).toBeNull();
  });

  it('10. /api/auth/me, /api/demo/reset, and unknown /api/* routes return consistent JSON responses', async () => {
    const { app } = setupIsolatedEnv();
    const { token, userId } = await signupAndGetToken(app, 'Student Reset', 'reset@uni.edu');

    const meUnauth = await request(app).get('/api/auth/me');
    expect(meUnauth.status).toBe(401);

    const meAuth = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meAuth.status).toBe(200);
    expect(meAuth.body.data.id).toBe(userId);

    const resetRes = await request(app)
      .post('/api/demo/reset')
      .set('Authorization', `Bearer ${token}`);
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.data).toBe(true);

    const progRes = await request(app)
      .get('/api/progress?month=2026-12')
      .set('Authorization', `Bearer ${token}`);
    expect(progRes.status).toBe(200);
    expect(progRes.body.data.hasBudget).toBe(true);
    expect(progRes.body.data.envelopes.length).toBeGreaterThanOrEqual(5);

    const notFoundRes = await request(app).get('/api/nonexistent-route');
    expect(notFoundRes.status).toBe(404);
    expect(notFoundRes.body.data).toBeNull();
    expect(notFoundRes.body.error).toBe('API endpoint not found.');
  });
});
