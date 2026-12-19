// Type-only augmentation: works around a TypeScript inference gap in
// `openapi-fetch` (see https://github.com/openapi-ts/openapi-typescript/issues,
// "single matching path collapses the generic Path parameter").
//
// `api.DELETE` and `api.PATCH` each have exactly one real path in this API
// ("/photos/{id}" and "/me/profile"). When a method has only one candidate
// path, `PathsWithMethod<paths, Method>` resolves to a single-member union,
// which TypeScript treats the same as a concrete (non-generic) literal. That
// collapses `FetchResponse<...>` into its two-member `{ data } | { error }`
// union with `data?: never` / `error?: never` taken literally as the bottom
// type `never`, rather than as "this branch does not apply". A mock that
// legitimately sets the unused field to `undefined` (the ordinary, correct
// shape of an `openapi-fetch` response) is then rejected, even though it
// matches the real response exactly.
//
// Methods with two or more candidate paths (every `GET` and `POST` call in
// this app) do not hit this: the wider union keeps the generic unresolved
// instead of collapsing it. Adding a second, uncallable path for `delete`
// and `patch` here gives TypeScript the same wider union for those two
// methods too, purely at the type level -- it adds no route, changes no
// request, and is never read by any code. Real application behaviour is
// unaffected; only the generic's cardinality changes.
import "@/api/schema";

declare module "@/api/schema" {
  interface paths {
    "/__unused-second-path-for-type-inference__": {
      delete: {
        parameters: {
          query?: never;
          header?: never;
          path?: never;
          cookie?: never;
        };
        requestBody?: never;
        responses: {
          200: {
            headers: Record<string, never>;
            content: { "application/json": Record<string, never> };
          };
          400: {
            headers: Record<string, never>;
            content: { "application/json": { code: string; message: string } };
          };
        };
      };
      patch: {
        parameters: {
          query?: never;
          header?: never;
          path?: never;
          cookie?: never;
        };
        requestBody?: never;
        responses: {
          200: {
            headers: Record<string, never>;
            content: { "application/json": Record<string, never> };
          };
          400: {
            headers: Record<string, never>;
            content: { "application/json": { code: string; message: string } };
          };
        };
      };
    };
  }
}
