import Hapi from '@hapi/hapi'

import { registerApiController } from '#/server/registration/controllers/register-api-controller.js'
import { CombinedRegistrationsStore } from '#/server/registration/store/combined-store.js'
import { FileUsersStore } from '#/server/registration/store/file-store.js'
import { MemoryRegistrationsStore } from '#/server/registration/store/memory-store.js'

const registration = {
  email: 'operator@example.com',
  firstName: 'Ola',
  lastName: 'Operator',
  loa: '1',
  enrolmentCount: 1,
  enrolmentRequestCount: 1
}

const relationship = {
  organisationName: 'Test Org',
  relationshipRole: 'Employee'
}

describe('#registerApiController', () => {
  let server
  let store

  beforeEach(() => {
    store = new CombinedRegistrationsStore({
      permanentStore: new FileUsersStore([]),
      ephemeralStore: new MemoryRegistrationsStore()
    })
    server = Hapi.server()
    server.decorate('request', 'registrationsStore', store)
    server.decorate('request', 'logger', {
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn()
    })
    server.route({
      method: 'POST',
      path: '/API/register',
      ...registerApiController
    })
  })

  const register = async (relationships) => {
    const { result } = await server.inject({
      method: 'POST',
      url: '/API/register',
      payload: { ...registration, relationships }
    })

    return store.listRelationships(result.userId)
  }

  it('should-store-the-payload-organisation-id-on-the-relationship', async () => {
    const organisationId = 'b8f1b1d4-6a0c-4b0e-9b5e-2f3a7a6c9d10'

    const [stored] = await register([{ ...relationship, organisationId }])

    expect(stored.organisationId).toBe(organisationId)
  })

  it('should-generate-a-relationship-id-separate-from-the-organisation-id', async () => {
    const organisationId = 'b8f1b1d4-6a0c-4b0e-9b5e-2f3a7a6c9d10'

    const [stored] = await register([{ ...relationship, organisationId }])

    expect(stored.relationshipId).toEqual(expect.any(String))
    expect(stored.relationshipId).not.toBe(organisationId)
  })

  it('should-keep-the-payload-relationship-id-when-given', async () => {
    const [stored] = await register([
      {
        ...relationship,
        organisationId: 'org-1',
        relationshipId: 'rel-1'
      }
    ])

    expect(stored).toMatchObject({
      organisationId: 'org-1',
      relationshipId: 'rel-1'
    })
  })

  it('should-generate-an-organisation-id-when-none-is-given', async () => {
    const [stored] = await register([relationship])

    expect(stored.organisationId).toEqual(expect.any(String))
  })
})
