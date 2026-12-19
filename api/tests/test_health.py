import asyncio

import httpx

from api.main import app


def test_health_is_typed_and_has_no_infrastructure_dependency():
    async def check():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(
            transport=transport, base_url="http://test"
        ) as client:
            response = await client.get("/api/v1/health")
            assert response.status_code == 200
            assert response.json() == {
                "status": "ok",
                "service": "databuilds-api",
                "version": "0.1.0",
            }
            assert (await client.get("/api/v1/projects")).status_code == 404

    asyncio.run(check())


def test_openapi_has_stable_operation_id():
    schema = app.openapi()
    operation = schema["paths"]["/api/v1/health"]["get"]
    assert operation["operationId"] == "get_health"
    assert operation["responses"]["200"]["content"]["application/json"]["schema"][
        "$ref"
    ].endswith("/HealthResponse")


def test_post_error_schema_matches_redacted_responses():
    for path in app.openapi()["paths"].values():
        if "post" in path:
            for code in ("408", "413", "422"):
                json_type = path["post"]["responses"][code]["content"][
                    "application/json"
                ]
                assert (
                    json_type["schema"]["$ref"] == "#/components/schemas/ErrorResponse"
                )
