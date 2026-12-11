import { motion, useReducedMotion } from "motion/react"
import { Card, CardDescription, CardHeader } from "@/components/ui/card"

export function App() {
  const reduceMotion = useReducedMotion()

  return (
    <motion.main
      className="mx-auto grid min-h-dvh max-w-md content-center px-6 py-8"
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18 }}
    >
      <Card>
        <CardHeader>
          <h1 className="text-2xl font-semibold">Interval Timer</h1>
          <CardDescription>Socle technique M00</CardDescription>
        </CardHeader>
      </Card>
    </motion.main>
  )
}
