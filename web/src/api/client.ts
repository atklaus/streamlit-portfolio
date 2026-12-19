import type { paths } from './openapi.generated';

type Endpoint = { [P in keyof paths]: paths[P]['post'] extends { requestBody: unknown; responses: { 200: unknown } } ? P : never }[keyof paths];
type Body<P extends Endpoint> = paths[P]['post']['requestBody']['content'];
type Input<P extends Endpoint> = Body<P> extends { 'application/json': infer T } ? T : Blob;
type Result<P extends Endpoint> = paths[P]['post']['responses'][200]['content']['application/json'];

export async function submit<P extends Endpoint>(path: P, input: Input<P>): Promise<Result<P>> {
  const binary = input instanceof Blob;
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': binary ? 'application/octet-stream' : 'application/json' },
    body: binary ? input : JSON.stringify(input),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(typeof error?.detail === 'string' ? error.detail : 'Service unavailable. Try again shortly.');
  }
  return response.json();
}
