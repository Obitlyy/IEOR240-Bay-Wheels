"""Step 2: the rebalancing LP (deterministic and SAA versions share one builder).

    min  sum_ij c_ij x_ij + (1/K) sum_w sum_i (p_e e_iw + p_f g_iw)
    s.t. y_i + sum_j x_ij - sum_j x_ji = s_i          (flow conservation)
         e_iw >= L_iw - y_i,  g_iw >= y_i - U_iw       (shortage / overflow)
         sum_ij x_ij <= B                              (crew capacity)
         0 <= y_i <= max(C_i, s_i);  x, e, g >= 0

K = 1 with averaged L, U gives the deterministic (EV) model.
Solved with HiGHS through scipy (no licence needed); method="highs-ds" is
dual simplex, "highs-ipm" is the interior point method.
"""
import time

import numpy as np
import scipy.sparse as sp
from scipy.optimize import linprog


def build_arcs(dist, R_km):
    n = dist.shape[0]
    I, J = np.nonzero((dist <= R_km) & ~np.eye(n, dtype=bool))
    return I, J


def solve_rebalancing(s, C, dist, L, M, params, method="highs-ds", arcs=None):
    """
    s    (N,)   bikes at each station tonight
    C    (N,)   dock capacity
    dist (N,N)  road distance in km
    L, M (K,N)  scenario bounds; U = C - M
    Returns a dict with moves, start inventories, costs, duals and timing.
    """
    s = np.asarray(s, float)
    C = np.asarray(C, float)
    L = np.atleast_2d(np.asarray(L, float))
    U = C[None, :] - np.atleast_2d(np.asarray(M, float))
    K, N = L.shape
    I, J = arcs if arcs is not None else build_arcs(dist, params["R_km"])
    nA = len(I)

    # variable blocks: [x (nA) | y (N) | e (K*N) | g (K*N)]
    ox, oy, oe, og = 0, nA, nA + N, nA + N + K * N
    nvar = og + K * N
    arc_cost = params["h"] + params["kappa"] * dist[I, J]
    c = np.concatenate([arc_cost, np.zeros(N),
                        np.full(K * N, params["p_e"] / K),
                        np.full(K * N, params["p_f"] / K)])

    # flow conservation: y_i + out_i - in_i = s_i
    rows = np.concatenate([np.arange(N), I, J])
    cols = np.concatenate([oy + np.arange(N), ox + np.arange(nA), ox + np.arange(nA)])
    vals = np.concatenate([np.ones(N), np.ones(nA), -np.ones(nA)])
    A_eq = sp.csr_matrix((vals, (rows, cols)), shape=(N, nvar))

    # shortage:  -y_i - e_iw <= -L_iw ;  overflow:  y_i - g_iw <= U_iw ; crew: sum x <= B
    kn = np.arange(K * N)
    station_of = np.tile(np.arange(N), K)
    r_short = np.concatenate([kn, kn])
    c_short = np.concatenate([oy + station_of, oe + kn])
    v_short = -np.ones(2 * K * N)
    r_over = K * N + np.concatenate([kn, kn])
    c_over = np.concatenate([oy + station_of, og + kn])
    v_over = np.concatenate([np.ones(K * N), -np.ones(K * N)])
    r_crew = np.full(nA, 2 * K * N)
    A_ub = sp.csr_matrix(
        (np.concatenate([v_short, v_over, np.ones(nA)]),
         (np.concatenate([r_short, r_over, r_crew]),
          np.concatenate([c_short, c_over, ox + np.arange(nA)]))),
        shape=(2 * K * N + 1, nvar))
    b_ub = np.concatenate([-L.ravel(), U.ravel(), [params["B"]]])

    bounds = np.zeros((nvar, 2))
    bounds[:, 1] = np.inf
    bounds[oy:oy + N, 1] = np.maximum(C, s)

    t0 = time.perf_counter()
    res = linprog(c, A_ub=A_ub, b_ub=b_ub, A_eq=A_eq, b_eq=s, bounds=bounds, method=method)
    solve_time = time.perf_counter() - t0
    if res.status != 0:
        raise RuntimeError(f"LP not solved: {res.message}")

    z = res.x
    x, y = z[ox:ox + nA], z[oy:oy + N]
    frac = np.abs(np.concatenate([x, y]) - np.round(np.concatenate([x, y])))
    return dict(
        arcs=(I, J), x=x, y=y, objective=res.fun,
        move_cost=float(arc_cost @ x),
        expected_penalty=float(res.fun - arc_cost @ x),
        bikes_moved=float(x.sum()),
        # marginals are d(objective)/d(rhs); report them as savings (positive = valuable)
        crew_shadow_price=float(-res.ineqlin.marginals[-1]),
        station_value=-res.eqlin.marginals,  # cost saved by one more bike at i tonight
        max_fractionality=float(frac.max()) if len(frac) else 0.0,
        solve_time=solve_time, n_vars=nvar, n_cons=A_ub.shape[0] + N, method=method,
        arc_cost=arc_cost,
    )


def integer_moves(sol, s):
    """Round an LP plan to whole bikes: floor each arc, never send more than a station holds."""
    I, J = sol["arcs"]
    x = np.floor(sol["x"] + 1e-6).astype(int)
    s = np.asarray(s, int)
    out = np.bincount(I, weights=x, minlength=len(s)).astype(int)
    for i in np.nonzero(out > s)[0]:          # rare: only if the LP routes bikes through a station
        excess = out[i] - s[i]
        for a in np.nonzero((I == i) & (x > 0))[0]:
            take = min(excess, x[a])
            x[a] -= take
            excess -= take
            if excess == 0:
                break
    inflow = np.bincount(J, weights=x, minlength=len(s)).astype(int)
    outflow = np.bincount(I, weights=x, minlength=len(s)).astype(int)
    y = s - outflow + inflow
    return x, y
