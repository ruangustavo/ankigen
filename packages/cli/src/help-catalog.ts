export type CommandDescription = {
  readonly name: string;
  readonly description: string;
  readonly arguments: readonly { readonly name: string; readonly required: boolean; readonly description: string }[];
  readonly options: readonly { readonly flags: string; readonly required: boolean; readonly description: string }[];
};

export type HelpCatalog = {
  readonly name: string;
  readonly description: string;
  readonly globalOptions: CommandDescription["options"];
  readonly commands: readonly CommandDescription[];
};

type DescribableArgument = {
  name(): string;
  readonly required: boolean;
  readonly description: string;
};

type DescribableOption = {
  readonly flags: string;
  readonly mandatory: boolean;
  readonly description: string;
};

type DescribableCommand = {
  name(): string;
  description(): string;
  readonly registeredArguments: readonly DescribableArgument[];
  readonly options: readonly DescribableOption[];
};

function optionsOf(command: DescribableCommand): CommandDescription["options"] {
  return command.options.map((option) => ({ flags: option.flags, required: option.mandatory, description: option.description }));
}

function describeCommand(command: DescribableCommand): CommandDescription {
  return {
    name: command.name(),
    description: command.description(),
    arguments: command.registeredArguments.map((argument) => ({
      name: argument.name(),
      required: argument.required,
      description: argument.description,
    })),
    options: optionsOf(command),
  };
}

export function helpCatalog(program: DescribableCommand & { readonly commands: readonly DescribableCommand[] }): HelpCatalog {
  return {
    name: program.name(),
    description: program.description(),
    globalOptions: optionsOf(program),
    commands: program.commands.map(describeCommand),
  };
}
