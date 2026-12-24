import { useState } from 'react'
import { useLocation } from 'react-router-dom'

import { Form, required, useLogin } from 'ra-core'

import { RaInput } from '@/components/ra-input'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { NO_ACCESS, NO_ACCESS_URL } from '@/hooks/use-require-admin'
import { errorMessage } from '@/lib/error-message'
import { cn } from '@/lib/utils'

export function LoginPage({ className, ...props }: React.ComponentPropsWithoutRef<'div'>) {
  const login = useLogin()
  const { pathname, search } = useLocation()
  const [failure, setFailure] = useState(pathname + search === NO_ACCESS_URL ? NO_ACCESS : null)
  const [pending, setPending] = useState(false)

  const handleSubmit = (values: Record<string, unknown>) => {
    if (pending) return
    setFailure(null)
    setPending(true)
    // After a success the page leaves, so the button stays off.
    login(values).catch((error: unknown) => {
      setFailure(errorMessage(error))
      setPending(false)
    })
  }

  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-sm">
        <div className={cn('flex flex-col gap-6', className)} {...props}>
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl">Login</CardTitle>
              <CardDescription>Enter your email below to login to the Kabiyè en Poche admin panel</CardDescription>
            </CardHeader>
            <CardContent>
              <Form className="flex flex-col gap-4" onSubmit={handleSubmit}>
                <RaInput label="Email" source="email" type="email" validate={required()} />
                <RaInput label="Password" source="password" type="password" validate={required()} />
                {failure && (
                  <p role="alert" className="text-destructive text-sm whitespace-pre-line">
                    {failure}
                  </p>
                )}
                <Button type="submit" disabled={pending}>
                  {pending ? 'Signing in…' : 'Sign in'}
                </Button>
              </Form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
