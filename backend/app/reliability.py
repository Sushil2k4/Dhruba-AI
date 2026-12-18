def calculate(total, failed, slo):
    empty = dict(
        success=None,
        error=None,
        allowed=None,
        consumed=None,
        remaining=None,
        burn=None,
        objective="Insufficient data",
    )
    if (
        total is None
        or failed is None
        or total < 1
        or failed < 0
        or failed > total + 1e-6
    ):
        return empty
    error = min(failed / total, 1) * 100
    allowed = total * (100 - slo) / 100
    burn = round(error / (100 - slo), 10)
    return dict(
        success=100 - error,
        error=error,
        allowed=allowed,
        consumed=burn * 100,
        remaining=100 - burn * 100,
        burn=burn,
        objective="Objective violated"
        if burn > 1
        else "At risk"
        if burn >= 0.8
        else "Meeting objective",
    )
