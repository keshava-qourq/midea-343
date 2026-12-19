"""Unit tests for PATCH /me/profile's bio validation (US-004.1): no HTTP, no Postgres."""

import pytest
from pydantic import ValidationError

from app.schemas import BIO_MAX_LENGTH, ProfileUpdateRequest


def test_ac014_accepts_a_bio_within_the_length_limit() -> None:
    bio = "Travel photographer based in Lisbon."
    assert ProfileUpdateRequest(bio=bio).bio == bio


def test_ac014_accepts_a_bio_exactly_at_the_length_limit() -> None:
    bio = "a" * BIO_MAX_LENGTH
    assert ProfileUpdateRequest(bio=bio).bio == bio


def test_ac014_rejects_a_bio_over_the_length_limit() -> None:
    """A bio longer than BIO_MAX_LENGTH is rejected with a message stating the limit
    (AC-014, TC-045), enforced server-side so a bypassed screen cannot save it."""
    with pytest.raises(ValidationError) as excinfo:
        ProfileUpdateRequest(bio="a" * (BIO_MAX_LENGTH + 1))
    assert str(BIO_MAX_LENGTH) in str(excinfo.value)
