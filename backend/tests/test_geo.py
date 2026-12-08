from app.utils.geo import haversine_km


def test_same_point_is_zero():
    assert haversine_km(12.97, 77.59, 12.97, 77.59) == 0


def test_bengaluru_to_mysuru_about_126km():
    assert 120 < haversine_km(12.9716, 77.5946, 12.2958, 76.6394) < 135


def test_symmetry():
    assert haversine_km(10, 20, 11, 21) == haversine_km(11, 21, 10, 20)
