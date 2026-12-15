"""Step 2: the rebalancing LP (deterministic and SAA versions share one builder).

    min  sum_ij c_ij x_ij + (1/K) sum_w sum_i (p_e e_iw + p_f g_iw)
    s.t. y_i + sum_j x_ij - sum_j x_ji = s_i          (flow conservation)
         e_iw >= L_iw - y_i,  g_iw >= y_i - U_iw       (shortage / overflow)
         sum_ij x_ij <= B                              (crew capacity)
         0 <= y_i <= max(C_i, s_i);  x, e, g >= 0

K = 1 with averaged L, U gives the deterministic (EV) model.
Solved with HiGHS through scipy (no licence needed); method="highs-ds" is
dual simplex, "highs-ipm" is the interior point method.

Variables are stacked as [x (one per arc) | y (N) | e (K*N) | g (K*N)].
"""
import time

import numpy as np
import scipy.sparse as sp
from scipy.optimize import linprog


def build_arcs(dist, R_km):
    """All ordered station pairs (i, j), i != j, at most R_km apart."""
    n = dist.shape[0]
    I, J = np.nonzero((dist <= R_km) & ~np.eye(n, dtype=bool))
    return I, J


def _flow_conservation(I, J, N, oy):
    """y_i + (bikes sent out of i) - (bikes sent into i) = s_i."""
    nA = len(I)
    rows = np.concatenate([np.arange(N), I, J])
    cols = np.concatenate([oy + np.arange(N), np.arange(nA), np.arange(nA)])
    vals = np.concatenate([np.ones(N), np.ones(nA), -np.ones(nA)])
    return rows, cols, vals


def _shortage_overflow_crew(nA, N, K, oy, oe, og, nvar):
    """-y_i - e_iw <= -L_iw ;  y_i - g_iw <= U_iw ;  sum x <= B  (one block of rows each)."""
    kn = np.arange(K * N)
    station_of = np.tile(np.arange(N), K)
    r_short = np.concatenate([kn, kn])
    c_short = np.concatenate([oy + station_of, oe + kn])
    v_short = -np.ones(2 * K * N)
    r_over = K * N + np.concatenate([kn, kn])
    c_over = np.concatenate([oy + station_of, og + kn])
    v_over = np.concatenate([np.ones(K * N), -np.ones(K * N)])
    r_crew = np.full(nA, 2 * K * N)
    return sp.csr_matrix(
        (np.concatenate([v_short, v_over, np.ones(nA)]),
         (np.concatenate([r_short, r_over, r_crew]),
          np.concatenate([c_short, c_over, np.arange(nA)]))),
        shape=(2 * K * N + 1, nvar))


def solve_rebalancing(s, C, dist, L, M, params, method="highs-ds", arcs=None):
    """
    s    (N,)   bikes at each station tonight
    C    (N,)   dock capacity
    dist (N,N)  road distance in km
    L, M (K,N)  scenario bounds; U = C - M
    Returns a dict with moves, start inventories, costs, the crew dual and timing.
    """
    s = np.asarray(s, float)
    C = np.asarray(C, float)
    L = np.atleast_2d(np.asarray(L, float))
    U = C[None, :] - np.atleast_2d(np.asarray(M, float))
    K, N = L.shape
    I, J = arcs if arcs is not None else build_arcs(dist, params["R_km"])
    nA = len(I)

    oy, oe, og = nA, nA + N, nA + N + K * N   # x starts at 0
    nvar = og + K * N
    arc_cost = params["h"] + params["kappa"] * dist[I, J]
    c = np.concatenate([arc_cost, np.zeros(N),
                        np.full(K * N, params["p_e"] / K),
                        np.full(K * N, params["p_f"] / K)])

    rows, cols, vals = _flow_conservation(I, J, N, oy)
    A_eq = sp.csr_matrix((vals, (rows, cols)), shape=(N, nvar))
    A_ub = _shortage_overflow_crew(nA, N, K, oy, oe, og, nvar)
    b_ub = np.concatenate([-L.ravel(), U.ravel(), [params["B"]]])

    bounds = np.zeros((nvar, 2))
    bounds[:, 1] = np.inf
    bounds[oy:oy + N, 1] = np.maximum(C, s)

    t0 = time.perf_counter()
    res = linprog(c, A_ub=A_ub, b_ub=b_ub, A_eq=A_eq, b_eq=s, bounds=bounds, method=method)
    solve_time = time.perf_counter() - t0
    if res.status != 0:
        raise RuntimeError(f"LP not solved: {res.message}")

    x, y = res.x[:nA], res.x[oy:oy + N]
    xy = np.concatenate([x, y])
    fractionality = np.abs(xy - np.round(xy))
    return dict(
        arcs=(I, J), x=x, y=y, objective=res.fun, arc_cost=arc_cost,
        move_cost=float(arc_cost @ x),
        # marginals are d(objective)/d(rhs); report the crew's as a saving (positive = valuable)
        crew_shadow_price=float(-res.ineqlin.marginals[-1]),
        max_fractionality=float(fractionality.max()) if len(fractionality) else 0.0,
        solve_time=solve_time, n_vars=nvar, n_cons=A_ub.shape[0] + N, method=method,
    )


def integer_moves(sol, s):
    """Round an LP plan to whole bikes: floor each arc, never send more than a station holds."""
    I, J = sol["arcs"]
    x = np.floor(sol["x"] + 1e-6).astype(int)
    s = np.asarray(s, int)
    n = len(s)
    sent = np.bincount(I, weights=x, minlength=n).astype(int)
    for i in np.nonzero(sent > s)[0]:          # rare: only if the LP routes bikes through a station
        excess = sent[i] - s[i]
        for a in np.nonzero((I == i) & (x > 0))[0]:
            take = min(excess, x[a])
            x[a] -= take
            excess -= take
            if excess == 0:
                break
    inflow = np.bincount(J, weights=x, minlength=n).astype(int)
    outflow = np.bincount(I, weights=x, minlength=n).astype(int)  # recount after any trimming
    return x, s - outflow + inflow
